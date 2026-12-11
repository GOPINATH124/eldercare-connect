const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const Elder = require('../models/Elder');
const Medicine = require('../models/Medicine');
const MedicineLog = require('../models/MedicineLog');
const Task = require('../models/Task');
const Vital = require('../models/Vital');
const Alert = require('../models/Alert');
const Appointment = require('../models/Appointment');
const Message = require('../models/Message');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

// Helper to build a Date N days ago at a given hour:minute
const daysAgoAt = (daysAgo, hour = 9, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d;
};

const runSeed = async () => {
  // Refuse to run in production
  if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to run seed script in production!');
    process.exit(1);
  }

  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is missing in .env');
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected for seeding...');

    // Clear existing collections
    await Promise.all([
      User.deleteMany({}),
      Elder.deleteMany({}),
      Medicine.deleteMany({}),
      MedicineLog.deleteMany({}),
      Task.deleteMany({}),
      Vital.deleteMany({}),
      Alert.deleteMany({}),
      Appointment.deleteMany({}),
      Message.deleteMany({}),
    ]);

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('Demo@1234', salt);

    // 1. Create demo users (1 admin, 2 family, 2 caregivers, 1 doctor)
    const users = await User.insertMany([
      {
        name: 'Admin User',
        email: 'admin@eldercare.demo',
        password: hashedPassword,
        phone: '9000000001',
        role: 'admin',
      },
      {
        name: 'Karthik Kumar',
        email: 'family1@eldercare.demo',
        password: hashedPassword,
        phone: '9000000002',
        role: 'family',
      },
      {
        name: 'Priya Nair',
        email: 'family2@eldercare.demo',
        password: hashedPassword,
        phone: '9000000003',
        role: 'family',
      },
      {
        name: 'Anitha Caregiver',
        email: 'caregiver1@eldercare.demo',
        password: hashedPassword,
        phone: '9000000004',
        role: 'caregiver',
      },
      {
        name: 'Suresh Caregiver',
        email: 'caregiver2@eldercare.demo',
        password: hashedPassword,
        phone: '9000000005',
        role: 'caregiver',
      },
      {
        name: 'Dr. Ramesh Babu',
        email: 'doctor@eldercare.demo',
        password: hashedPassword,
        phone: '9000000006',
        role: 'doctor',
      },
    ]);

    const [admin, family1, family2, caregiver1, caregiver2, doctor] = users;

    // 2. Create 2 elders linked to different families, caregivers, and doctor
    const elder1 = await Elder.create({
      name: 'Meenakshi Sundaram',
      age: 74,
      gender: 'female',
      address: '12 Anna Nagar, Chennai',
      conditions: ['Hypertension', 'Type 2 Diabetes'],
      allergies: ['Penicillin'],
      emergencyContacts: [
        { name: 'Karthik Kumar', phone: '9000000002', relation: 'Son' },
      ],
      familyMembers: [family1._id],
      caregivers: [caregiver1._id],
      doctor: doctor._id,
      createdBy: family1._id,
    });

    const elder2 = await Elder.create({
      name: 'Raghavan Nair',
      age: 79,
      gender: 'male',
      address: '45 RS Puram, Coimbatore',
      conditions: ['Mild Arthritis', 'Hypertension'],
      allergies: ['Sulfa drugs'],
      emergencyContacts: [
        { name: 'Priya Nair', phone: '9000000003', relation: 'Daughter' },
      ],
      familyMembers: [family2._id],
      caregivers: [caregiver2._id],
      doctor: doctor._id,
      createdBy: family2._id,
    });

    // 3. Create 3 medicines per elder
    const startDate = daysAgoAt(15, 0, 0);
    const elder1Meds = await Medicine.insertMany([
      {
        elder: elder1._id,
        name: 'Metformin 500mg',
        dosage: '1 tablet',
        times: ['08:00', '20:00'],
        startDate,
        instructions: 'After meals',
        createdBy: doctor._id,
      },
      {
        elder: elder1._id,
        name: 'Amlodipine 5mg',
        dosage: '1 tablet',
        times: ['09:00'],
        startDate,
        instructions: 'Morning with water',
        createdBy: doctor._id,
      },
      {
        elder: elder1._id,
        name: 'Vitamin D3',
        dosage: '1 capsule',
        times: ['21:00'],
        startDate,
        instructions: 'Before sleep',
        createdBy: family1._id,
      },
    ]);

    const elder2Meds = await Medicine.insertMany([
      {
        elder: elder2._id,
        name: 'Losartan 50mg',
        dosage: '1 tablet',
        times: ['08:30'],
        startDate,
        instructions: 'Morning',
        createdBy: doctor._id,
      },
      {
        elder: elder2._id,
        name: 'Calcium 500mg',
        dosage: '1 tablet',
        times: ['13:00'],
        startDate,
        instructions: 'After lunch',
        createdBy: doctor._id,
      },
      {
        elder: elder2._id,
        name: 'Atorvastatin 10mg',
        dosage: '1 tablet',
        times: ['21:30'],
        startDate,
        instructions: 'At night',
        createdBy: doctor._id,
      },
    ]);

    // 4. Create medicine logs for the last 10 days (Elder 1 has 3+ misses in 1 week)
    const logDocs = [];
    for (let d = 10; d >= 1; d--) {
      // Elder 1: misses on days 2, 4, 6 (3 misses within 7 days)
      const isElder1Missed = d === 2 || d === 4 || d === 6;
      const e1Time1 = daysAgoAt(d, 8, 0);
      logDocs.push({
        medicine: elder1Meds[0]._id,
        elder: elder1._id,
        scheduledTime: e1Time1,
        status: isElder1Missed ? 'missed' : 'taken',
        takenAt: isElder1Missed ? null : new Date(e1Time1.getTime() + 10 * 60000),
        markedBy: isElder1Missed ? null : caregiver1._id,
      });

      const e1Time2 = daysAgoAt(d, 9, 0);
      logDocs.push({
        medicine: elder1Meds[1]._id,
        elder: elder1._id,
        scheduledTime: e1Time2,
        status: 'taken',
        takenAt: new Date(e1Time2.getTime() + 5 * 60000),
        markedBy: caregiver1._id,
      });

      // Elder 2: mostly taken, 1 miss on day 5
      const isElder2Missed = d === 5;
      const e2Time1 = daysAgoAt(d, 8, 30);
      logDocs.push({
        medicine: elder2Meds[0]._id,
        elder: elder2._id,
        scheduledTime: e2Time1,
        status: isElder2Missed ? 'missed' : 'taken',
        takenAt: isElder2Missed ? null : new Date(e2Time1.getTime() + 8 * 60000),
        markedBy: isElder2Missed ? null : caregiver2._id,
      });
    }
    const insertedLogs = await MedicineLog.insertMany(logDocs);

    // 5. Create tasks
    await Task.insertMany([
      {
        elder: elder1._id,
        title: 'Morning Walk (15 mins)',
        description: 'Assist with short walk in garden',
        assignedTo: caregiver1._id,
        dueTime: daysAgoAt(1, 7, 30),
        status: 'done',
        completedAt: daysAgoAt(1, 7, 50),
        notes: 'Completed comfortably',
        createdBy: family1._id,
      },
      {
        elder: elder1._id,
        title: 'Check evening blood sugar',
        description: 'Log glucometer reading before dinner',
        assignedTo: caregiver1._id,
        dueTime: daysAgoAt(0, 19, 0),
        status: 'pending',
        createdBy: family1._id,
      },
      {
        elder: elder2._id,
        title: 'Knee physiotherapy exercises',
        description: '10 reps gentle leg lifts',
        assignedTo: caregiver2._id,
        dueTime: daysAgoAt(1, 10, 0),
        status: 'done',
        completedAt: daysAgoAt(1, 10, 25),
        createdBy: family2._id,
      },
    ]);

    // 6. Create vitals (bp and sugar for 10 days)
    const vitalDocs = [];
    for (let d = 10; d >= 1; d--) {
      vitalDocs.push(
        {
          elder: elder1._id,
          type: 'bp',
          value: 125 + (d % 8),
          value2: 80 + (d % 5),
          unit: 'mmHg',
          recordedBy: caregiver1._id,
          recordedAt: daysAgoAt(d, 9, 30),
        },
        {
          elder: elder1._id,
          type: 'sugar',
          value: 130 + (d % 15),
          unit: 'mg/dL',
          recordedBy: caregiver1._id,
          recordedAt: daysAgoAt(d, 9, 35),
        },
        {
          elder: elder2._id,
          type: 'bp',
          value: 120 + (d % 6),
          value2: 78 + (d % 4),
          unit: 'mmHg',
          recordedBy: caregiver2._id,
          recordedAt: daysAgoAt(d, 10, 0),
        },
        {
          elder: elder2._id,
          type: 'sugar',
          value: 112 + (d % 10),
          unit: 'mg/dL',
          recordedBy: caregiver2._id,
          recordedAt: daysAgoAt(d, 10, 5),
        }
      );
    }
    await Vital.insertMany(vitalDocs);

    // 7. Create alerts
    const missedLog = insertedLogs.find((l) => l.status === 'missed');
    await Alert.insertMany([
      {
        elder: elder1._id,
        type: 'missed_dose',
        message: 'Missed dose of Metformin 500mg (3+ misses in 7 days)',
        severity: 'high',
        status: 'open',
        relatedLog: missedLog ? missedLog._id : null,
      },
      {
        elder: elder2._id,
        type: 'sos',
        message: 'Test SOS alert - resolved after check-in',
        severity: 'high',
        status: 'resolved',
        resolvedBy: family2._id,
        resolvedAt: daysAgoAt(2, 16, 0),
      },
    ]);

    // 8. Create appointments
    const nextWeek = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    await Appointment.insertMany([
      {
        elder: elder1._id,
        doctor: doctor._id,
        requestedBy: family1._id,
        dateTime: nextWeek,
        reason: 'Monthly diabetes & BP review',
        status: 'confirmed',
      },
      {
        elder: elder2._id,
        doctor: doctor._id,
        requestedBy: family2._id,
        dateTime: new Date(nextWeek.getTime() + 2 * 60 * 60 * 1000),
        reason: 'Knee pain follow-up',
        status: 'requested',
      },
    ]);

    // 9. Create chat messages & notes
    await Message.insertMany([
      {
        elder: elder1._id,
        sender: family1._id,
        text: 'Good morning! Did Amma take her morning tablets?',
        type: 'chat',
      },
      {
        elder: elder1._id,
        sender: caregiver1._id,
        text: 'Yes, Amlodipine taken at 9:05 AM after breakfast.',
        type: 'note',
      },
      {
        elder: elder2._id,
        sender: doctor._id,
        text: 'Please continue daily knee exercises and log BP twice a week.',
        type: 'note',
      },
    ]);

    console.log('\nDemo data seeded successfully! Login password for all: Demo@1234\n');
    console.table([
      { Role: 'admin', Email: 'admin@eldercare.demo', Password: 'Demo@1234' },
      { Role: 'family', Email: 'family1@eldercare.demo', Password: 'Demo@1234' },
      { Role: 'family', Email: 'family2@eldercare.demo', Password: 'Demo@1234' },
      { Role: 'caregiver', Email: 'caregiver1@eldercare.demo', Password: 'Demo@1234' },
      { Role: 'caregiver', Email: 'caregiver2@eldercare.demo', Password: 'Demo@1234' },
      { Role: 'doctor', Email: 'doctor@eldercare.demo', Password: 'Demo@1234' },
    ]);

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exit(1);
  }
};

runSeed();
