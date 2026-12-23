import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

const DialogContext = createContext(null);

/**
 * QNAHUT's own question boxes, instead of the plain ones from Windows or the
 * browser. `ask` settles with the key of the button that was pressed, or null
 * for Cancel and Escape.
 */
export function DialogProvider({ children }) {
  const [question, setQuestion] = useState(null);

  const ask = useCallback(
    (options) =>
      new Promise((resolve) => {
        setQuestion((before) => {
          // A newer question takes over; the one it replaces counts as cancelled.
          before?.answer(null);
          return {
            ...options,
            answer: (key) => {
              setQuestion((now) => (now?.title === options.title ? null : now));
              resolve(key);
            },
          };
        });
      }),
    [],
  );

  const value = useMemo(() => ({ ask, question }), [ask, question]);
  return <DialogContext.Provider value={value}>{children}</DialogContext.Provider>;
}

export const useAsk = () => useContext(DialogContext).ask;

/** A yes-or-no question. */
export function useConfirm() {
  const ask = useAsk();
  return useCallback(
    async (title, { text, yes, danger = false }) =>
      (await ask({ title, text, choices: [{ key: 'yes', label: yes, danger }] })) === 'yes',
    [ask],
  );
}

/** Draws the open question. It sits inside the themed page to wear its colours. */
export function DialogHost() {
  const { question } = useContext(DialogContext);
  const ref = useRef(null);

  useEffect(() => {
    if (question && !ref.current.open) ref.current.showModal();
  }, [question]);

  if (!question) return null;
  const { title, text, note, choices, answer } = question;
  return (
    <dialog
      ref={ref}
      className="ask"
      aria-labelledby="ask-title"
      onCancel={(event) => {
        event.preventDefault();
        answer(null);
      }}
      // Shortcuts and the panel underneath must not hear these keys.
      onKeyDown={(event) => event.stopPropagation()}
    >
      <h2 id="ask-title">{title}</h2>
      {text && <p>{text}</p>}
      {note && <p className="ask-note">{note}</p>}
      <div className="ask-choices">
        {choices.map(({ key, label, danger }, index) => (
          <button
            key={key}
            type="button"
            className={`btn ${danger ? 'btn-danger' : index === 0 ? 'btn-primary' : ''}`}
            autoFocus={index === 0 && !danger}
            onClick={() => answer(key)}
          >
            {label}
          </button>
        ))}
        <button type="button" className="btn btn-ghost" onClick={() => answer(null)}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}
