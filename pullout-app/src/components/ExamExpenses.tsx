import { useState } from "react";
import type { FormEvent } from "react";
import type { Exam, ExpenseCategory } from "../lib/types";
import { EXPENSE_CATEGORIES } from "../lib/types";
import {
  EXPENSE_LABELS,
  examSpend,
  formatINR,
  withExpense,
  withExpensesEnabled,
  withoutExpense,
} from "../lib/syllabus";
import { formatExamDate } from "../lib/time";
import { IconPlus, IconTrash, IconWallet, IconX } from "./Icons";

type Props = {
  exam: Exam;
  onUpdate: (fn: (exam: Exam) => Exam) => void;
};

export function ExamExpenses({ exam, onUpdate }: Props) {
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("application");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");

  const spent = examSpend(exam);
  const hasSaved = exam.expenses.length > 0;
  const off = !exam.expensesEnabled;

  if (off) {
    return (
      <section className="card expense-card" aria-labelledby="expense-title-off">
        <div className="row-head">
          <h3 id="expense-title-off">Exam expenses</h3>
          <span className="pill">Optional</span>
        </div>
        <p className="muted small">
          {hasSaved
            ? `Expense tracking is off. Your ${exam.expenses.length} saved ${exam.expenses.length === 1 ? "expense is" : "expenses are"} kept and will show again when you turn it on.`
            : "Track exam fees, books, coaching and materials for this exam — all in one place, off until you turn it on."}
        </p>
        <button
          className="btn btn-ghost btn-sm"
          style={{ marginTop: 14 }}
          onClick={() => onUpdate((e) => withExpensesEnabled(e, true))}
        >
          <IconWallet size={18} /> {hasSaved ? `Show expenses (${formatINR(spent)})` : "Turn on expense tracking"}
        </button>
      </section>
    );
  }

  const totals = EXPENSE_CATEGORIES.map((c) => ({
    category: c,
    total: exam.expenses.filter((e) => e.category === c).reduce((a, e) => a + e.amount, 0),
  })).filter((t) => t.total > 0);

  const sorted = [...exam.expenses].sort((a, b) => b.createdAt - a.createdAt);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!label.trim()) {
      setError("Give the expense a name.");
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter an amount greater than 0.");
      return;
    }
    setError("");
    onUpdate((ex) => withExpense(ex, { label, amount: value, category, dueDate }));
    setLabel("");
    setAmount("");
    setDueDate("");
  };

  return (
    <section className="card expense-card" aria-labelledby="expense-title">
      <div className="row-head">
        <h3 id="expense-title">Exam expenses</h3>
        <button
          className="link-btn"
          onClick={() => onUpdate((e) => withExpensesEnabled(e, false))}
          aria-label="Hide expense tracking"
        >
          Hide
        </button>
      </div>

      <div className="spend-total">
        <span className="spend-label">Total spent on {exam.name}</span>
        <span className="spend-num">{formatINR(spent)}</span>
      </div>
      {totals.length > 0 && (
        <div className="spend-chips">
          {totals.map((t) => (
            <span className="spend-chip" key={t.category}>
              {EXPENSE_LABELS[t.category]} <b>{formatINR(t.total)}</b>
            </span>
          ))}
        </div>
      )}

      {sorted.length > 0 ? (
        <ul className="expense-list">
          {sorted.map((ex) => (
            <li key={ex.id} className="expense-row">
              <div className="row-main">
                <span className="row-title">{ex.label}</span>
                <span className="row-sub">
                  {EXPENSE_LABELS[ex.category]}
                  {ex.dueDate ? ` · due ${formatExamDate(ex.dueDate)}` : ""}
                </span>
              </div>
              <span className="expense-amt">{formatINR(ex.amount)}</span>
              <button
                className="icon-btn icon-btn-sm icon-btn-quiet"
                aria-label={`Delete expense ${ex.label}`}
                onClick={() => onUpdate((e) => withoutExpense(e, ex.id))}
              >
                <IconX size={15} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Nothing logged yet. Add your first exam expense below.</p>
      )}

      <form className="expense-form" onSubmit={submit} noValidate>
        <h4>Add an expense</h4>
        <div className="field">
          <label htmlFor="exp-label">What did you pay for?</label>
          <input
            id="exp-label"
            className="input input-sm"
            type="text"
            maxLength={70}
            placeholder="e.g. JEE Main application fee"
            value={label}
            onChange={(e) => {
              setLabel(e.target.value);
              setError("");
            }}
          />
        </div>
        <div className="expense-grid">
          <div className="field">
            <label htmlFor="exp-amount">Amount (₹)</label>
            <input
              id="exp-amount"
              className="input input-sm"
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              placeholder="0"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError("");
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="exp-cat">Category</label>
            <select
              id="exp-cat"
              className="input input-sm"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {EXPENSE_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="exp-due">
              Due date <span className="optional">(optional)</span>
            </label>
            <input
              id="exp-due"
              className="input input-sm"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary btn-sm" type="submit">
          <IconPlus size={16} /> Add expense
        </button>
        {exam.expenses.length > 0 && (
          <p className="muted small expense-hint">
            <IconTrash size={13} /> Hiding keeps your expenses — they come back when you turn tracking on again.
          </p>
        )}
      </form>
    </section>
  );
}
