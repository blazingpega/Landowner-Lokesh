// Silk Board: everything you might want to tweak lives here.
// All money is in plain rupees.
window.SB = {};

SB.RULES = {
  salary: 100000,        // for passing Majestic
  fine: 50000,           // to leave the Silk Board jam
  startCash: 1500000,
  auctionStep: 10000,
  minBet: 10000,
  unit: 1000,         // the computer players think in thousands
  lineRent: [20000, 40000, 80000, 120000], // by how many transports the owner has
  utilRent: [3000, 6000],  // times the dice, for one utility or both
  // Rent as a share of an area's price: bare, 1 to 4 houses, apartment
  rentShare: [0.1, 0.4, 0.8, 1.2, 1.6, 2],
};

// 7 Up 7 Down, the side bet on Gamba squares: two dice, and what a win pays for each rupee staked
SB.BETS = {
  low:   { name: 'Under 7', pays: 1, wins: n => n < 7 },
  seven: { name: 'Exactly 7', pays: 4, wins: n => n === 7 },
  high:  { name: 'Over 7', pays: 1, wins: n => n > 7 },
};

SB.GROUPS = {
  brown:  { name: 'Far outskirts',  color: '#8b5a3a', ink: '#fff', build: 30000 },
  sky:    { name: 'Edge of town',   color: '#79c6e6', ink: '#0c2b26', build: 30000 },
  pink:   { name: 'Getting there',  color: '#e65a98', ink: '#fff', build: 60000 },
  orange: { name: 'IT corridor',    color: '#f08a2c', ink: '#0c2b26', build: 60000 },
  red:    { name: 'Old Bangalore',  color: '#d63a2f', ink: '#fff', build: 90000 },
  yellow: { name: 'Leafy and pricey', color: '#f5cb2b', ink: '#0c2b26', build: 90000 },
  green:  { name: 'The happening side', color: '#2f9e5c', ink: '#fff', build: 120000 },
  blue:   { name: 'Old money',      color: '#2b49ad', ink: '#fff', build: 120000 },
};

{
  const area = (name, group, price, note) => ({ type: 'area', name, group, price, note, rent: SB.RULES.rentShare.map(x => Math.round(price * x)) });
  const line = (name, icon, note) => ({ type: 'line', name, icon, price: 200000, note });
  const util = (name, icon, note) => ({ type: 'util', name, icon, price: 150000, note });
  const chance = { type: 'card', deck: 'namma', name: 'Chance', icon: 'namma' };
  const chest = { type: 'card', deck: 'gamba', name: 'Gamba', icon: 'gamba' };

  SB.TILES = [
    { type: 'start', name: 'Majestic', icon: 'majestic', note: 'Collect ₹1,00,000 each time you pass or land here.' },
    area('Attibele', 'brown', 60000, 'Almost Tamil Nadu. The toll booth is included in the view.'),
    { ...chest },
    area('Anekal', 'brown', 60000, 'Quiet town, plenty of plots, long drive to anything.'),
    { type: 'tax', name: 'Property tax', icon: 'tax', amount: 100000, note: 'Pay ₹1,00,000.' },
    line('Metro', 'metro', 'Fast, cool, and you stand the whole way.'),
    area('Kengeri', 'sky', 100000, 'Satellite town on the Mysore Road side.'),
    { ...chance },
    area('Nelamangala', 'sky', 100000, 'Where the Tumkur Road traffic finally breathes.'),
    area('Electronic City', 'sky', 120000, 'Big campuses, bigger flyover.'),
    { type: 'jail', name: 'Silk Board', icon: 'signal', note: 'Just visiting, unless you are stuck in the jam.' },
    area('Yelahanka', 'pink', 140000, 'Air show parking for one week a year.'),
    util('BESCOM', 'bulb', 'Keeps the lights on, mostly.'),
    area('BTM Layout', 'pink', 140000, 'Bachelors, bikes and biryani.'),
    area('Peenya', 'pink', 160000, 'Factories, lathes and lorries.'),
    line('Taxi', 'taxi', 'Arriving in 2 minutes, for the last 20 minutes.'),
    area('KR Puram', 'orange', 180000, 'Hanging bridge in front, tech corridor behind.'),
    { ...chest },
    area('JP Nagar', 'orange', 180000, 'Nine phases and still going.'),
    area('Whitefield', 'orange', 200000, 'Offices, malls and one famous commute.'),
    { type: 'park', name: 'Cubbon Park', icon: 'park', note: 'Sit under a tree. Nothing to pay.' },
    area('Rajajinagar', 'red', 220000, 'Broad roads, big temples, bigger mall.'),
    { ...chance },
    area('Basavanagudi', 'red', 220000, 'Bull Temple, groundnut fair and proper dosas.'),
    area('Malleshwaram', 'red', 240000, 'Flowers, filter coffee and the 8th Cross crowd.'),
    line('BMTC', 'bmtc', 'Right side, right side! Hold on to something.'),
    area('Jayanagar', 'yellow', 260000, 'Planned blocks and very serious shopping.'),
    area('Hebbal', 'yellow', 260000, 'Lake on one side, flyover on all the others.'),
    util('BWSSB', 'drop', 'Cauvery water, on alternate days.'),
    area('Frazer Town', 'yellow', 280000, 'Bakeries by day, kebabs by night.'),
    { type: 'gojail', name: 'Traffic Police', icon: 'police', note: 'Diverted straight to Silk Board.' },
    area('Indiranagar', 'green', 300000, '100 Feet Road. Every building is a brewery.'),
    area('Koramangala', 'green', 300000, 'Someone is pitching at the next table.'),
    { ...chest },
    area('MG Road', 'green', 320000, 'The boulevard everybody still calls "town".'),
    line('KIA Airport', 'plane', 'Leave home three hours before you leave home.'),
    { ...chance },
    area('Sadashivanagar', 'blue', 350000, 'Compound walls taller than your house.'),
    { type: 'tax', name: 'Builder extras', icon: 'extras', amount: 50000, note: 'Clubhouse, parking, "documentation". Pay ₹50,000.' },
    area('Lavelle Road', 'blue', 400000, 'If you have to ask, it is already sold.'),
  ];
}

// Card effects: cash, each (from every player; negative pays them), to, back, near, jam, pass, repairs [per house, per apartment]
SB.DECKS = {
  namma: {
    name: 'Chance',
    cards: [
      { text: 'All signals green, all the way. Go to Majestic and collect your salary.', to: 0 },
      { text: 'A friend swears the brewery is "just five minutes away". Go to Indiranagar.', to: 31 },
      { text: 'Your startup needs a fancier address. Go to Lavelle Road.', to: 39 },
      { text: 'New joining, new campus. Go to Whitefield.', to: 19 },
      { text: 'Dosa craving at 7 am. Go to Basavanagudi.', to: 23 },
      { text: 'Cab cancelled on you. Take the next transport: Metro, BMTC, Taxi or Airport. Its owner gets double fare.', near: 'line' },
      { text: 'Tanker did not come. Go to the next utility. Its owner gets 10 times your dice.', near: 'util' },
      { text: 'Google Maps said it was a road. It is not a road. Go back 3 squares.', back: 3 },
      { text: 'You took the Outer Ring Road at 6 pm. Go straight to Silk Board.', jam: true },
      { text: 'You know a shortcut through HSR. Keep this to escape Silk Board once.', pass: true },
      { text: 'Seed round closed! Collect ₹1,50,000.', cash: 150000 },
      { text: 'Your old site got a khata at last. Collect ₹1,00,000.', cash: 100000 },
      { text: 'Auto driver wants "one and a half". Pay ₹15,000.', cash: -15000 },
      { text: 'Rain got into the basement. Pay ₹15,000 for each house and ₹60,000 for each apartment.', repairs: [15000, 60000] },
    ],
  },
  gamba: {
    name: 'Gamba',
    cards: [
      { text: 'Jackpot! Three sevens in a row. Collect ₹2,00,000.', cash: 200000 },
      { text: 'You backed the right horse at the Turf Club. Collect ₹1,00,000.', cash: 100000 },
      { text: 'Your lottery ticket was one digit off, but still. Collect ₹50,000.', cash: 50000 },
      { text: 'You ran the Diwali card table, and the house won. Every player gives you ₹10,000.', each: 10000 },
      { text: 'Royal flush at a terrace party. Collect ₹25,000.', cash: 25000 },
      { text: 'Full house at apartment housie night. Collect ₹20,000.', cash: 20000 },
      { text: 'You lost the bet on the cricket. Give every player ₹20,000.', each: -20000 },
      { text: '"Just one more spin." Pay ₹50,000.', cash: -50000 },
      { text: 'You went all in with a pair of twos. Pay ₹1,00,000.', cash: -100000 },
      { text: 'You said red. It landed on black. Pay ₹20,000.', cash: -20000 },
      { text: 'You won a lucky charm. Keep this to escape Silk Board once.', pass: true },
      { text: 'You bet you could beat the evening traffic. Go straight to Silk Board.', jam: true },
      { text: 'You won a free ride home. Go to Majestic and collect your salary.', to: 0 },
      { text: 'You bet your buildings would pass inspection. Pay ₹20,000 for each house and ₹80,000 for each apartment.', repairs: [20000, 80000] },
    ],
  },
};

SB.TOKENS = [
  { id: 'auto', name: 'Auto' }, { id: 'bus', name: 'BMTC bus' }, { id: 'coffee', name: 'Filter coffee' },
  { id: 'dosa', name: 'Masala dosa' }, { id: 'scooter', name: 'Scooter' }, { id: 'laptop', name: 'Laptop' },
];
SB.COLORS = ['#ff6f5e', '#2fb8a6', '#9a78ee', '#f2a51f', '#4f93ff', '#8ab534'];
SB.BOTNAMES = ['Landlord Lokesh', 'Techie Tanvi', 'Auto Anand', 'Startup Sneha', 'Uncle Umesh', 'Aunty Asha'];

// 1500000 -> "₹15,00,000"
SB.money = n => (n < 0 ? '−' : '') + '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN');
