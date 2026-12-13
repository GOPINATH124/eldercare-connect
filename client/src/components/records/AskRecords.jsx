import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { DaySheet } from '../ui/DaySheet';
import { Button } from '../ui/Button';
import { useLanguage } from '../../context/LanguageContext';
import styles from './Records.module.css';

function renderAnswerWithCitations(text) {
  const parts = String(text || '').split(/(\[\d+\])/g);
  return parts.map((part, idx) => {
    const match = part.match(/^\[(\d+)\]$/);
    if (match) {
      const num = match[1];
      return (
        <button
          key={idx}
          type="button"
          className={styles.citationBtn}
          onClick={() => {
            const el = document.getElementById(`rag-source-${num}`);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }}
        >
          {part}
        </button>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function AskRecords({ elderId, hasReadyDocs = true }) {
  const { language: appLang, t } = useLanguage();
  const [question, setQuestion] = useState('');
  const [askLang, setAskLang] = useState(appLang);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState('');
  const [currentResult, setCurrentResult] = useState(null);
  const [feedbackSent, setFeedbackSent] = useState(false);

  const [history, setHistory] = useState([]);
  const [visibleCount, setVisibleCount] = useState(5);

  const loadHistory = useCallback(async () => {
    try {
      const res = await apiRequest(`/elders/${elderId}/questions`);
      setHistory(res.data.questions || []);
    } catch {
      // Ignore background history error
    }
  }, [elderId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleAsk = async (e) => {
    if (e) e.preventDefault();
    const trimmed = question.trim();
    if (trimmed.length < 3 || trimmed.length > 500) {
      setAskError(t('errQuestionLength'));
      return;
    }

    setAskError('');
    setAsking(true);
    setFeedbackSent(false);

    try {
      const res = await apiRequest(`/elders/${elderId}/ask`, {
        method: 'POST',
        body: JSON.stringify({ question: trimmed, language: askLang }),
      });
      setCurrentResult(res.data);
      setQuestion('');
      await loadHistory();
    } catch (err) {
      if (err.status === 429) {
        setAskError(t('rateLimitMsg'));
      } else {
        setAskError(err.message || 'Could not search records.');
      }
    } finally {
      setAsking(false);
    }
  };

  const handleFeedback = async (helpful) => {
    if (!currentResult?.questionId) return;
    try {
      await apiRequest(`/questions/${currentResult.questionId}/feedback`, {
        method: 'PUT',
        body: JSON.stringify({ helpful }),
      });
      setFeedbackSent(true);
    } catch {
      // Ignore feedback error
    }
  };

  const today = new Date();
  const dateNumeral = String(today.getDate());
  const weekday = today.toLocaleDateString(
    appLang === 'ta' ? 'ta-IN' : 'en-IN',
    { weekday: 'long' }
  );

  return (
    <DaySheet
      dateNumeral={dateNumeral}
      weekday={weekday}
      meta={t('askRecordsTitle')}
    >
      <div className={styles.wrap}>
        {!hasReadyDocs && (
          <p className={styles.privacyNote}>{t('uploadFirstMsg')}</p>
        )}

        <form onSubmit={handleAsk} className={styles.wrap}>
          <div>
            <label
              htmlFor={`ask-input-${elderId}`}
              style={{ display: 'block', fontWeight: 600, marginBottom: '4px' }}
            >
              {t('askRecordsTitle')}
            </label>
            <textarea
              id={`ask-input-${elderId}`}
              className={styles.textarea}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t('askPlaceholder')}
              maxLength={500}
              disabled={!hasReadyDocs || asking}
            />
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: '6px',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <span style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
                {question.length} / 500
              </span>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <select
                  aria-label="Answer language"
                  value={askLang}
                  onChange={(e) => setAskLang(e.target.value)}
                  className={styles.select}
                  style={{ width: 'auto', minHeight: '40px' }}
                >
                  <option value="en">English</option>
                  <option value="ta">தமிழ்</option>
                </select>

                <Button
                  type="submit"
                  variant="primary"
                  disabled={!hasReadyDocs || asking}
                >
                  {asking ? t('searchingRecords') : t('askBtn')}
                </Button>
              </div>
            </div>
          </div>
        </form>

        <p style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
          {t('askDisclaimer')}
        </p>

        {hasReadyDocs && !currentResult && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className={styles.exampleBtn}
              onClick={() => setQuestion(t('exampleQ1'))}
            >
              {t('exampleQ1')}
            </button>
            <button
              type="button"
              className={styles.exampleBtn}
              onClick={() => setQuestion(t('exampleQ2'))}
            >
              {t('exampleQ2')}
            </button>
          </div>
        )}

        {askError && (
          <div role="alert" aria-live="polite">
            <p className={styles.errorText}>{askError}</p>
            <Button variant="secondary" onClick={handleAsk}>
              {t('tryAgainBtn')}
            </Button>
          </div>
        )}

        {currentResult && (
          <div className={styles.answerBox} aria-live="polite">
            {currentResult.found ? (
              <>
                <div style={{ whiteSpace: 'pre-wrap' }}>
                  {renderAnswerWithCitations(currentResult.answer)}
                </div>

                <span style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
                  {currentResult.source === 'ai'
                    ? t('sourceRagAi')
                    : t('sourceRagPassages')}
                </span>

                {currentResult.sources && currentResult.sources.length > 0 && (
                  <div>
                    <h3 style={{ fontSize: 'var(--text-base)', marginBottom: '6px' }}>
                      {t('sourcesHeading')}
                    </h3>
                    <ul className={styles.sourceList}>
                      {currentResult.sources.map((src, idx) => {
                        const num = src.number || idx + 1;
                        const docTitle =
                          src.documentTitle || src.document?.title || 'Document';
                        return (
                          <li
                            key={idx}
                            id={`rag-source-${num}`}
                            className={styles.sourceItem}
                          >
                            <strong>
                              [{num}] {docTitle}
                            </strong>
                            {src.snippet && (
                              <p style={{ fontSize: '14px', marginTop: '4px' }}>
                                {src.snippet}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <div>
                <p style={{ fontWeight: 600 }}>{t('notFoundInRecords')}</p>
                <p style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
                  {t('notFoundSuggest')}
                </p>
              </div>
            )}

            {currentResult.questionId && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                <span style={{ fontSize: '14px' }}>{t('wasHelpful')}</span>
                {feedbackSent ? (
                  <span style={{ fontSize: '14px', color: 'var(--teal-deep)', fontWeight: 600 }}>
                    {t('thanksNoted')}
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      className={styles.inlineBtn}
                      onClick={() => handleFeedback(true)}
                    >
                      {t('yesWord')}
                    </button>
                    <button
                      type="button"
                      className={styles.inlineBtn}
                      onClick={() => handleFeedback(false)}
                    >
                      {t('noWord')}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {history.length > 0 && (
          <div style={{ borderTop: '1px solid var(--line)', paddingTop: '12px' }}>
            <h3 style={{ fontSize: 'var(--text-base)', marginBottom: '8px' }}>
              {t('earlierQuestionsTitle')}
            </h3>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {history.slice(0, visibleCount).map((item) => (
                <li key={item._id}>
                  <button
                    type="button"
                    className={styles.exampleBtn}
                    onClick={() => {
                      setCurrentResult({
                        questionId: item._id,
                        question: item.question,
                        answer: item.answer,
                        sources: item.sources || [],
                        found: item.found,
                        source: item.source,
                      });
                      setFeedbackSent(item.helpful !== null && item.helpful !== undefined);
                    }}
                  >
                    {item.question}
                  </button>
                </li>
              ))}
            </ul>
            {visibleCount < history.length && (
              <div style={{ marginTop: '8px' }}>
                <Button
                  variant="secondary"
                  onClick={() => setVisibleCount((c) => c + 5)}
                >
                  {t('showMoreBtn')}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </DaySheet>
  );
}
