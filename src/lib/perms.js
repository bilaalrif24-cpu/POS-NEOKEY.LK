// What each business role may write. Enforced on the server for every sync operation.
export const ROLE_WRITE = {
  owner: '*',
  manager: '*',
  accountant: ['e', 'sup', 'pur', 'sp', 'pr', 'cat', 'wl'],
  cashier: ['s', 'c', 'm', 'cd', 'wl', 'sr', 'lt'],
};
export const INC_ALLOWED = { p: ['st'], c: ['bal', 'pts'], sup: ['bal'] };
// Who may apply a numeric adjustment (stock / balances). A cashier cannot edit products but a sale must reduce stock.
export const INC_ROLES = { p: ['owner', 'manager', 'cashier', 'accountant'], c: ['owner', 'manager', 'cashier'], sup: ['owner', 'manager', 'accountant'] };
export const CAN_DELETE = ['owner', 'manager'];
export const canWrite = (role, col) => { const w = ROLE_WRITE[role]; return w === '*' || (Array.isArray(w) && w.includes(col)); };
export const isManager = (role) => role === 'owner' || role === 'manager';
export const ROLES = ['owner', 'manager', 'cashier', 'accountant'];
