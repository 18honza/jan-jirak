// Sample data: revenue in CZK for one school year, and the number of schools that stock the drink.
const sales = [
  { id: 'gorilla', name: 'Gorilla', total: 18816, schools: 3, color: '#FF8A00' },
  { id: 'reign', name: 'Reign', total: 18270, schools: 2, color: '#E5252A' },
  { id: 'ghost', name: 'Ghost', total: 18205, schools: 2, color: '#9B7BEA' },
  { id: 'prime', name: 'Prime', total: 17380, schools: 2, color: '#2F6BFF' },
  { id: 'celsius', name: 'Celsius', total: 16300, schools: 2, color: '#F7C600' },
  { id: 'nocco', name: 'Nocco', total: 6768, schools: 1, color: '#E83E97' },
];

export const CZK_PER_CAN = 1000;

export const drinks = sales.map((drink) => {
  const perSchool = Math.round(drink.total / drink.schools);
  const cans = Math.round(drink.total / CZK_PER_CAN);
  return { ...drink, perSchool, cans, sinks: cans - Math.round(perSchool / CZK_PER_CAN) };
});

export type Drink = (typeof drinks)[number];

export const czk = (value: number) => value.toLocaleString('en-US');
