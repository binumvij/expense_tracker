// schema.ts

export interface ExpenseData {
  amount: number;
  currency: string;
  category: string;
  date: string; // YYYY-MM-DD
  payment_method: string;
  confidence: number;
  notes?: string;
}

export function validateExpense(data: any): { valid: boolean; error?: string; data?: ExpenseData } {
  if (typeof data.amount !== 'number') return { valid: false, error: 'Amount must be a number' };
  if (typeof data.currency !== 'string') return { valid: false, error: 'Currency must be a string' };
  if (typeof data.category !== 'string') return { valid: false, error: 'Category must be a string' };
  if (typeof data.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
     return { valid: false, error: 'Date must be YYYY-MM-DD' };
  }
  return { valid: true, data: data as ExpenseData };
}
