// Fake database for testing. One user ("u1"), made-up ids.
export const USER = 'u1';
export const IDS = {
  flour: 'aaaaaaaaaaaaaaaaaaaaaa01', sugar: 'aaaaaaaaaaaaaaaaaaaaaa02', butter: 'aaaaaaaaaaaaaaaaaaaaaa03',
  cocoa: 'aaaaaaaaaaaaaaaaaaaaaa04', cream: 'aaaaaaaaaaaaaaaaaaaaaa05',
  cake: 'bbbbbbbbbbbbbbbbbbbbbb01', brownies: 'bbbbbbbbbbbbbbbbbbbbbb02', empty: 'bbbbbbbbbbbbbbbbbbbbbb03',
};

export const materials = [
  { _id: IDS.flour,  user: USER, name: 'Flour',  unit: 'kg', price: 150,  purchaseQuantity: 1,   stockQuantity: 12, lowStockLevel: 5 },
  { _id: IDS.sugar,  user: USER, name: 'Sugar',  unit: 'kg', price: 200,  purchaseQuantity: 1,   stockQuantity: 3,  lowStockLevel: 5 },   // low stock
  { _id: IDS.butter, user: USER, name: 'Butter', unit: 'kg', price: 1800, purchaseQuantity: 1,   stockQuantity: 0,  lowStockLevel: 2 },   // out of stock
  { _id: IDS.cocoa,  user: USER, name: 'Cocoa',  unit: 'g',  price: 900,  purchaseQuantity: 250, stockQuantity: 150, lowStockLevel: 200 }, // low stock
  { _id: IDS.cream,  user: USER, name: 'Cream',  unit: 'kg', price: 500,  purchaseQuantity: 1,   stockQuantity: 4,  lowStockLevel: 0 },
  { _id: 'other', user: 'u2', name: 'Someone else', unit: 'kg', price: 1, purchaseQuantity: 1, stockQuantity: 0, lowStockLevel: 0 }, // must never show
];

export const products = [
  // the worked example: 75 + 50 + 100 + 50 = 275, 27.5 per unit
  { _id: IDS.cake, user: USER, name: 'Chocolate cake', stockQuantity: 6, productionQuantity: 10, labourCost: 100, otherCosts: 50, sellingPrice: 40,
    recipe: [{ material: IDS.flour, quantityUsed: 500, unit: 'g' }, { material: IDS.sugar, quantityUsed: 250, unit: 'g' }] },
  // cream is stored in kg but the recipe uses ml: gives a warning, page still loads
  { _id: IDS.brownies, user: USER, name: 'Brownies', stockQuantity: 24, productionQuantity: 24, labourCost: 200, otherCosts: 0, sellingPrice: 0,
    recipe: [{ material: IDS.cocoa, quantityUsed: 100, unit: 'g' }, { material: IDS.cream, quantityUsed: 200, unit: 'ml' }] },
  // production quantity 0: costPerUnit must be null
  { _id: IDS.empty, user: USER, name: 'Empty batch', stockQuantity: 0, productionQuantity: 0, labourCost: 50, otherCosts: 0, sellingPrice: 0, recipe: [] },
  { _id: 'bbbbbbbbbbbbbbbbbbbbbb99', user: 'u2', name: 'Not yours', stockQuantity: 0, productionQuantity: 1, labourCost: 0, otherCosts: 0, sellingPrice: 0, recipe: [] },
];

const day = 86400000;
export const logs = [
  { _id: 'l1', user: USER, type: 'use',     itemName: 'Flour',    quantity: 500, unit: 'g',     note: '',        createdAt: new Date(Date.now() - 1 * 3600e3).toISOString() },
  { _id: 'l2', user: USER, type: 'produce', itemName: 'Brownies', quantity: 24,  unit: 'piece', note: '',        createdAt: new Date(Date.now() - 2 * 3600e3).toISOString() },
  { _id: 'l3', user: USER, type: 'use',     itemName: 'Butter',   quantity: 200, unit: 'g',     note: '',        createdAt: new Date(Date.now() - day).toISOString() },
  { _id: 'l4', user: USER, type: 'use',     itemName: 'Sugar',    quantity: 1,   unit: 'kg',    note: 'Cake',    createdAt: new Date(Date.now() - 2 * day).toISOString() },
  { _id: 'l5', user: USER, type: 'produce', itemName: 'Chocolate cake', quantity: 10, unit: 'piece', note: '',  createdAt: new Date(Date.now() - 3 * day).toISOString() },
  { _id: 'l6', user: USER, type: 'use',     itemName: 'Cocoa',    quantity: 50,  unit: 'g',     note: 'older than 5 - must not show', createdAt: new Date(Date.now() - 4 * day).toISOString() },
];
