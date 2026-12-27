import magdonSmall from '../assets/prints/magdon-phone.webp';
import magdon from '../assets/prints/magdon.webp';
import portfolioSmall from '../assets/prints/portfolio-phone.webp';
import portfolio from '../assets/prints/portfolio.webp';
import vendingSmall from '../assets/prints/vending-phone.webp';
import vending from '../assets/prints/vending.webp';
import vyventSmall from '../assets/prints/vyvent-phone.webp';
import vyvent from '../assets/prints/vyvent.webp';
import { links } from './links';

/* `small` shows one panel of `image` in large type, for narrow windows. */
export const projects = [
  {
    id: 'magdon',
    giant: 'Magdon',
    name: 'Magdon Design',
    text: 'The website of a graphic design, photo and video studio in Ostrava. I did all of the website work.',
    notes: ['In Czech.', "The photos and printed work on it are the studio's."],
    link: { href: links.magdon, label: 'Visit magdon.cz' },
    image: magdon,
    small: magdonSmall,
    alt: 'The first screen of magdon.cz, with a row of printed catalogues and guides on dark wood. Its headline, “Dáváme vaší prezentaci profesionální podobu.”, means “We give your presentation a professional look.”',
  },
  {
    id: 'portfolio',
    giant: 'Portfolio',
    name: 'Portfolio Command Center',
    text: 'A local Python dashboard for my Trading212 account. It recommends; it never places an order. Built with Streamlit, pandas, cvxpy and plotly.',
    notes: ['Sample portfolio, not my account.', 'AI-assisted: daily research runs through Claude Code.'],
    link: { href: links.repos.portfolio, label: 'View the dashboard on GitHub' },
    image: portfolio,
    small: portfolioSmall,
    alt: "The dashboard's Risk tab for a sample portfolio. A matrix shows how three holdings move together: MU and VUSA.L 0.36, SAP.DE and VUSA.L 0.23, MU and SAP.DE -0.21.",
  },
  {
    id: 'vending',
    giant: 'Vending',
    name: 'Vending machine database',
    text: 'A friend and I are exploring energy drink machines in high schools. I modelled the business in SQL first: six tables, three schools, one school year of sales.',
    notes: ['Sample data.', 'Claude was my tutor and helped draft the write-up.'],
    link: { href: links.repos.vending, label: 'View the database on GitHub' },
    image: vending,
    small: vendingSmall,
    alt: 'Revenue per school by drink, from the sample data: Reign 9,135 CZK, Ghost 9,103, Prime 8,690, Celsius 8,150, Nocco 6,768 and Gorilla last with 6,272.',
  },
  {
    id: 'vyvent',
    giant: 'Vyvent',
    name: 'Vyvent',
    text: 'A prototype of a Czech event ticket marketplace, from catalogue to checkout. Built with React, TypeScript, Vite and Tailwind.',
    notes: ['Mock data.', 'It is not a live product.'],
    link: { href: links.repos.vyvent, label: 'View the prototype on GitHub' },
    image: vyvent,
    small: vyventSmall,
    alt: 'The Vyvent catalogue in Czech: an event card for Colours of Ostrava with its place, date, price and a button to buy a ticket.',
  },
];
