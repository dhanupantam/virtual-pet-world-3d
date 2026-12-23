/**
 * Game catalogs and room configuration for Virtual Pet World 3D Simulator.
 */
(function (global) {
  const PUPPY_BREEDS = [
    {
      id: 'sunny',
      name: 'Sunny',
      breed: 'Golden Retriever',
      tagline: 'Cheerful, bouncy, and loves belly rubs!',
      coatColor: 0xe8a854,
      bellyColor: 0xfdf0d5,
      earColor: 0xc97b32,
      spotColor: null,
      earStyle: 'floppy',
      tailStyle: 'wag',
      swatch: '#e8a854'
    },
    {
      id: 'oreo',
      name: 'Oreo',
      breed: 'Spotted Dalmatian',
      tagline: 'Playful zoomies expert with cute ink spots!',
      coatColor: 0xf8fafc,
      bellyColor: 0xffffff,
      earColor: 0x262936,
      spotColor: 0x262936,
      earStyle: 'floppy',
      tailStyle: 'wag',
      swatch: '#f1f5f9'
    },
    {
      id: 'cocoa',
      name: 'Cocoa',
      breed: 'Chocolate Pup',
      tagline: 'Sweet, cuddly, and always ready for treats!',
      coatColor: 0x7b4b2a,
      bellyColor: 0xd9a773,
      earColor: 0x543018,
      spotColor: 0xd9a773,
      earStyle: 'floppy',
      tailStyle: 'wag',
      swatch: '#7b4b2a'
    },
    {
      id: 'mochi',
      name: 'Mochi',
      breed: 'Cream Shiba',
      tagline: 'Perky-eared little cloud with a curly tail!',
      coatColor: 0xf3b37a,
      bellyColor: 0xfff8eb,
      earColor: 0xd6894b,
      spotColor: null,
      earStyle: 'perky',
      tailStyle: 'curly',
      swatch: '#f3b37a'
    }
  ];

  const FOOD_ITEMS = [
    {
      id: 'milk',
      name: 'Warm Milk',
      icon: '🥛',
      hunger: 20,
      happiness: 10,
      energy: 6,
      points: 10,
      color: 0xffffff,
      desc: 'Creamy warm saucer of puppy milk'
    },
    {
      id: 'biscuits',
      name: 'Biscuits',
      icon: '🍪',
      hunger: 24,
      happiness: 12,
      energy: 5,
      points: 12,
      color: 0xdca15d,
      desc: 'Crunchy oven-baked puppy biscuits'
    },
    {
      id: 'bone',
      name: 'Juicy Bone',
      icon: '🦴',
      hunger: 28,
      happiness: 18,
      energy: 6,
      points: 15,
      color: 0xfff2cc,
      desc: 'Classic chewy bone for strong teeth'
    },
    {
      id: 'meat',
      name: 'Savory Meat',
      icon: '🥩',
      hunger: 42,
      happiness: 16,
      energy: 12,
      points: 18,
      color: 0xd94848,
      desc: 'Hearty gourmet steak feast!'
    },
    {
      id: 'treats',
      name: 'Rainbow Treats',
      icon: '🍬',
      hunger: 16,
      happiness: 28,
      energy: 8,
      points: 20,
      color: 0xff7eb6,
      desc: 'Colourful frosted star & bone treats'
    }
  ];

  const ACCESSORIES = {
    collars: [
      { id: 'none', name: 'No Collar', icon: '⭕', cost: 0, color: null, tagColor: null },
      { id: 'red_classic', name: 'Ruby Collar', icon: '❤️', cost: 0, color: 0xef476f, tagColor: 0xffd166 },
      { id: 'sky_stud', name: 'Sky Blue', icon: '💎', cost: 35, color: 0x38bdf8, tagColor: 0xe2e8f0 },
      { id: 'mint_bell', name: 'Mint Bell', icon: '🔔', cost: 55, color: 0x10b981, tagColor: 0xfde047 },
      { id: 'royal_gold', name: 'Royal Gold', icon: '✨', cost: 90, color: 0x7c3aed, tagColor: 0xfbbf24 }
    ],
    clothes: [
      { id: 'none', name: 'Natural Fur', icon: '🐾', cost: 0, color: null, accent: null, style: 'none' },
      { id: 'bandana', name: 'Polka Bandana', icon: '🧣', cost: 0, color: 0xff6b6b, accent: 0xffffff, style: 'bandana' },
      { id: 'sweater', name: 'Cozy Sweater', icon: '🧶', cost: 50, color: 0x3b82f6, accent: 0xfbbf24, style: 'sweater' },
      { id: 'hoodie', name: 'Mint Hoodie', icon: '🧥', cost: 80, color: 0x14b8a6, accent: 0xffffff, style: 'sweater' },
      { id: 'cape', name: 'Hero Cape', icon: '🦸', cost: 120, color: 0xe11d48, accent: 0xfacc15, style: 'cape' }
    ],
    hats: [
      { id: 'none', name: 'Bare Ears', icon: '🐶', cost: 0, color: null, style: 'none' },
      { id: 'party', name: 'Party Hat', icon: '🥳', cost: 40, color: 0xff5e7e, accent: 0xffd166, style: 'party' },
      { id: 'cap', name: 'Sporty Cap', icon: '🧢', cost: 65, color: 0x2563eb, accent: 0xffffff, style: 'cap' },
      { id: 'flower', name: 'Flower Crown', icon: '🌸', cost: 85, color: 0xf472b6, accent: 0x4ade80, style: 'flower' },
      { id: 'crown', name: 'Royal Crown', icon: '👑', cost: 150, color: 0xfbbf24, accent: 0xef4444, style: 'crown' }
    ]
  };

  /**
   * 4 connected 3D rooms laid out side-by-side along X for seamless camera glides:
   * Bedroom (x = -12), Kitchen (x = 0), Bathroom (x = +12), Garden (x = +25)
   */
  const ROOMS = {
    bedroom: {
      id: 'bedroom',
      label: 'Bedroom',
      icon: '🛏️',
      centerX: -12,
      standPos: { x: -12.0, z: 1.6 },
      bedPos: { x: -14.2, z: -1.4 },
      camPos: { x: -10.8, y: 4.5, z: 8.6 },
      camLook: { x: -12.3, y: 1.35, z: -0.6 }
    },
    kitchen: {
      id: 'kitchen',
      label: 'Kitchen',
      icon: '🍽️',
      centerX: 0,
      standPos: { x: 0, z: 1.4 },
      bowlPos: { x: 1.45, z: -0.55 },
      camPos: { x: 0.4, y: 4.3, z: 8.4 },
      camLook: { x: 0.1, y: 1.25, z: -0.5 }
    },
    bathroom: {
      id: 'bathroom',
      label: 'Bathroom',
      icon: '🛁',
      centerX: 12,
      standPos: { x: 11.4, z: 1.5 },
      tubPos: { x: 13.3, y: 0.56, z: -1.1 },
      camPos: { x: 12.2, y: 4.5, z: 8.5 },
      camLook: { x: 12.2, y: 1.25, z: -0.6 }
    },
    garden: {
      id: 'garden',
      label: 'Garden',
      icon: '🌳',
      centerX: 25,
      standPos: { x: 25, z: 1.2 },
      ballHome: { x: 26.8, z: 0.6 },
      toyHome: { x: 23.0, z: 1.5 },
      camPos: { x: 25.0, y: 5.2, z: 10.6 },
      camLook: { x: 25.0, y: 1.2, z: -0.5 }
    }
  };

  global.PetSimData = {
    PUPPY_BREEDS,
    FOOD_ITEMS,
    ACCESSORIES,
    ROOMS
  };
})(window);
