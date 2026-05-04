import { z } from "zod";
import { normalizeSplitType } from "@/lib/splitTypes";

const participantRow = z.object({
  user_id: z.coerce.number().int().positive(),
  amount: z.string().optional(),
  percent: z.string().optional(),
});

export const createExpenseSchema = z
  .object({
    title: z.string().min(1, "Title is required").max(200),
    amount: z.string().min(1, "Amount is required"),
    currency: z.string().length(3),
    group_id: z.coerce.number().int().positive(),
    paid_by_id: z
      .string()
      .min(1, "Choose who paid")
      .transform((s) => parseInt(s, 10))
      .pipe(z.number().int().positive()),
    split_type: z.string().min(1),
    category_id: z
      .string()
      .min(1, "Pick a category")
      .transform((s) => parseInt(s, 10))
      .pipe(z.number().int().positive()),
    expense_date: z.string().min(1, "Date is required"),
    splits: z.array(participantRow),
  })
  .superRefine((data, ctx) => {
    const total = Number.parseFloat(data.amount);
    if (!Number.isFinite(total) || total <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Amount must be a positive number",
        path: ["amount"],
      });
      return;
    }

    const mode = normalizeSplitType(data.split_type);
    const paidId = Number(data.paid_by_id);
    const splitUserIds = new Set(
      data.splits.map((s) => Number(s.user_id)).filter((n) => Number.isFinite(n) && n > 0),
    );

    if (!data.splits.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          mode === "equal"
            ? "Use “Fill equal splits” after choosing participants."
            : mode === "percentage"
              ? "Add each member’s share percentage (steppers below)."
              : "Enter each person’s exact amount (steppers below).",
        path: ["splits"],
      });
      return;
    }

    if (!splitUserIds.has(paidId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "The payer must be included in the split. For equal splits, keep them checked or pick them again under Paid by.",
        path: ["paid_by_id"],
      });
    }

    if (mode === "percentage") {
      let sumPct = 0;
      for (let i = 0; i < data.splits.length; i++) {
        const raw = String(data.splits[i].percent ?? "").replace(",", ".").trim();
        const p = Number.parseFloat(raw);
        if (!Number.isFinite(p) || p < 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Enter a valid percentage (0 or greater).",
            path: ["splits", i, "percent"],
          });
          return;
        }
        sumPct += p;
      }
      if (Math.abs(sumPct - 100) > 0.02) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Percentages must add up to exactly 100%. Current total: ${sumPct.toFixed(2)}%.`,
          path: ["splits"],
        });
      }
      return;
    }

    /* equal + exact: dollar amounts on each row */
    let sumCents = 0;
    const expectedCents = Math.round(total * 100);
    for (let i = 0; i < data.splits.length; i++) {
      const raw = String(data.splits[i].amount ?? "").replace(",", ".").trim();
      const a = Number.parseFloat(raw);
      if (!Number.isFinite(a) || a <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Each person needs a positive amount.",
          path: ["splits", i, "amount"],
        });
        return;
      }
      sumCents += Math.round(a * 100);
    }
    if (sumCents !== expectedCents) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Split amounts must add up to the expense total (${data.amount}). Current sum: ${(sumCents / 100).toFixed(2)}.`,
        path: ["splits"],
      });
    }
  });

export const updateExpenseSchema = z
  .object({
    amount: z.string().min(1),
    splits: z.array(
      z.object({
        user_id: z.coerce.number().int().positive(),
        amount: z.string().min(1),
      }),
    ).min(1),
  })
  .superRefine((data, ctx) => {
    const total = Number.parseFloat(data.amount);
    if (!Number.isFinite(total) || total <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Amount must be a positive number",
        path: ["amount"],
      });
      return;
    }
    let sum = 0;
    for (const s of data.splits) {
      sum += Number.parseFloat(s.amount);
    }
    if (Math.round(total * 100) !== Math.round(sum * 100)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Splits must sum to amount",
        path: ["splits"],
      });
    }
  });
