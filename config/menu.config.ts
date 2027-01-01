/** The TV screens: menu, wishes and directions for guests. Edit freely, then push to GitHub. */
export interface Dish {
  name: string;
  /** Greek name, shown smaller. */
  greek?: string;
  /** What is in it. */
  with?: string;
}

export const wishes = {
  greeting: 'Καλή Χρονιά!',
  year: '2027',
  blessing: 'Με υγεία, αγάπη και χαρά',
  nameDay: 'Χρόνια Πολλά, Γιαγιά Κική!',
  nameDayLine: 'Happy Name Day to all who celebrate',
};

export const appetizers = {
  title: 'Appetizers',
  greek: 'Ορεκτικά',
  directions: [
    { text: 'Get your drink from the', room: 'Family Room' },
    { text: 'Appetizers are in the', room: 'Living Room' },
  ],
  dishes: [
    { name: 'Tyropita', greek: 'Τυρόπιτα' },
    { name: 'Spanakopita', greek: 'Σπανακόπιτα' },
    { name: 'BBQ Meatballs' },
    { name: 'Feta Pomegranate Dip' },
    { name: 'Chips & Dip' },
    { name: 'Charcuterie' },
  ] as Dish[],
};

export const entrees = {
  title: 'Entrées',
  greek: 'Κυρίως Πιάτα',
  groups: [
    {
      title: 'Salads',
      dishes: [
        { name: 'Green Salad', with: 'Spring mix, figs, cucumbers, green onion, pecans, pears, pomegranates, balsamic vinaigrette' },
        { name: 'Greek Salad', greek: 'Χωριάτικη Σαλάτα' },
      ],
    },
    {
      title: 'Sides',
      dishes: [
        { name: 'Greek Baby Potatoes' },
        { name: 'Honey-Glazed Carrots', with: 'Baby carrots with rosemary' },
        { name: 'Traditional Greek Stuffing', with: 'Beef, chestnuts, raisins, pine nuts' },
        { name: 'Broccoli Cheese Casserole' },
        { name: 'Dolmades', greek: 'Ντολμάδες' },
      ],
    },
    {
      title: 'Roasts',
      dishes: [
        { name: 'Pork Roast', with: 'Chestnuts, prunes, pine nuts, raisins' },
        { name: 'Greek-Style Roasted Lamb' },
        { name: 'Prime Rib' },
      ],
    },
  ] as { title: string; dishes: Dish[] }[],
};

export const desserts = {
  title: 'Dessert',
  greek: 'Γλυκά',
  dishes: [
    { name: 'Vasilopita', greek: 'Βασιλόπιτα' },
    { name: 'Galaktoboureko', greek: 'Γαλακτομπούρεκο' },
    { name: 'Melomakarona', greek: 'Μελομακάρονα' },
    { name: 'Kourabiedes', greek: 'Κουραμπιέδες' },
    { name: 'Tiramisu' },
    { name: 'Rum Balls' },
    { name: 'Chocolate Cookies' },
    { name: 'Fruit Platter' },
  ] as Dish[],
};
