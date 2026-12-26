type Field = { name: string; to?: string };
export type Table = { name: string; fields: Field[] };

const table = (name: string, columns: string): Table => ({
  name,
  // "location_id>Locations" is a foreign key into Locations.
  fields: columns.split(' ').map((column) => {
    const [field, to] = column.split('>');
    return { name: field, to };
  }),
});

/** The six tables of the vending database, in the three columns of the drawing. */
export const schema: Table[][] = [
  [table('Locations', 'id name city type install_date'), table('Suppliers', 'id name contact')],
  [
    table('Machines', 'id location_id>Locations capacity install_date status'),
    table('Products', 'id name brand category unit_size supplier_id>Suppliers'),
  ],
  [
    table('Sales', 'id machine_id>Machines product_id>Products date quantity_sold unit_price'),
    table('Restocks', 'id machine_id>Machines product_id>Products date quantity unit_cost'),
  ],
];

export const query = `SELECT p.brand,
       SUM(s.quantity_sold * s.unit_price) AS total_czk,
       COUNT(DISTINCT m.location_id) AS schools,
       ROUND(SUM(s.quantity_sold * s.unit_price)
             / COUNT(DISTINCT m.location_id)) AS czk_per_school
FROM Sales s
JOIN Products p ON p.id = s.product_id
JOIN Machines m ON m.id = s.machine_id
GROUP BY p.id
ORDER BY czk_per_school DESC;`;
