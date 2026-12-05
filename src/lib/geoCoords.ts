export type GeoPoint = {
  lat: number;
  lng: number;
  country: string;
  isBangladesh: boolean;
};

type PlaceEntry = GeoPoint & { aliases: string[] };

const PLACES: PlaceEntry[] = [
  // ── Bangladesh ──
  { aliases: ['dhaka', 'gazipur', 'narayanganj', 'savar'], lat: 23.81, lng: 90.41, country: 'Bangladesh', isBangladesh: true },
  { aliases: ["cox's bazar", 'coxs bazar', 'cox bazar', 'kolatoli', 'inani', 'himchari'], lat: 21.43, lng: 92.01, country: 'Bangladesh', isBangladesh: true },
  { aliases: ["saint martin", 'st martin', 'narikel jinjira', 'chhera dwip'], lat: 20.63, lng: 92.32, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['sundarban', 'sundarbans', 'mongla', 'katka', 'karamjal'], lat: 22.02, lng: 89.55, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['sajek', 'sajek valley', 'ruilui', 'konglak'], lat: 23.38, lng: 92.29, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['sylhet', 'jaflong', 'ratargul', 'lalakhal', 'shadapathor', 'bholaganj'], lat: 24.90, lng: 91.87, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['tanguar haor', 'sunamganj', 'tekerghat', 'jadukata', 'niladri'], lat: 25.14, lng: 91.09, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['srimangal', 'sreemangal', 'lawachara', 'madhobpur', 'moulvibazar'], lat: 24.31, lng: 91.73, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['bandarban', 'nilgiri', 'nilachal', 'chimbuk', 'keokradong', 'boga lake'], lat: 22.19, lng: 92.22, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['alikadam', 'alikodom', 'dim pahar', 'marayon tong'], lat: 21.65, lng: 92.30, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['rangamati', 'kaptai', 'shubholong'], lat: 22.65, lng: 92.17, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['khagrachari', 'alutila', 'risang'], lat: 23.11, lng: 91.98, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['chattogram', 'chittagong', 'sitakunda', 'patenga', 'mirsharai'], lat: 22.36, lng: 91.78, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['kuakata', 'patuakhali'], lat: 21.82, lng: 90.12, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['khulna', 'bagerhat'], lat: 22.84, lng: 89.54, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['rajshahi', 'paharpur', 'naogaon'], lat: 24.37, lng: 88.60, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['bogura', 'bogra', 'mahasthangarh'], lat: 24.85, lng: 89.37, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['rangpur', 'dinajpur', 'panchagarh', 'tetulia'], lat: 25.74, lng: 89.25, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['barishal', 'barisal', 'bhola'], lat: 22.70, lng: 90.35, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['mymensingh', 'birishiri', 'netrokona'], lat: 24.75, lng: 90.40, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['cumilla', 'comilla', 'mainamati'], lat: 23.46, lng: 91.18, country: 'Bangladesh', isBangladesh: true },
  { aliases: ['bangladesh'], lat: 23.68, lng: 90.35, country: 'Bangladesh', isBangladesh: true },

  // ── South & Southeast Asia ──
  { aliases: ['kathmandu', 'pokhara', 'nagarkot', 'chitwan', 'nepal', 'everest'], lat: 27.72, lng: 85.32, country: 'Nepal', isBangladesh: false },
  { aliases: ['bhutan', 'thimphu', 'paro', 'punakha'], lat: 27.47, lng: 89.64, country: 'Bhutan', isBangladesh: false },
  { aliases: ['maldives', 'male', 'malé', 'maafushi'], lat: 4.17, lng: 73.51, country: 'Maldives', isBangladesh: false },
  { aliases: ['sri lanka', 'colombo', 'kandy', 'ella', 'galle', 'nuwara eliya'], lat: 7.29, lng: 80.63, country: 'Sri Lanka', isBangladesh: false },
  { aliases: ['bangkok', 'pattaya', 'thailand'], lat: 13.76, lng: 100.50, country: 'Thailand', isBangladesh: false },
  { aliases: ['phuket', 'krabi', 'phi phi'], lat: 7.88, lng: 98.39, country: 'Thailand', isBangladesh: false },
  { aliases: ['chiang mai'], lat: 18.79, lng: 98.98, country: 'Thailand', isBangladesh: false },
  { aliases: ['kuala lumpur', 'genting', 'malaysia', 'penang', 'langkawi'], lat: 3.14, lng: 101.69, country: 'Malaysia', isBangladesh: false },
  { aliases: ['singapore', 'sentosa'], lat: 1.35, lng: 103.82, country: 'Singapore', isBangladesh: false },
  { aliases: ['bali', 'ubud', 'denpasar', 'indonesia', 'jakarta'], lat: -8.41, lng: 115.19, country: 'Indonesia', isBangladesh: false },
  { aliases: ['vietnam', 'hanoi', 'ho chi minh', 'da nang', 'ha long'], lat: 21.03, lng: 105.85, country: 'Vietnam', isBangladesh: false },
  { aliases: ['kolkata', 'darjeeling', 'sikkim', 'gangtok', 'shillong', 'meghalaya'], lat: 22.57, lng: 88.36, country: 'India', isBangladesh: false },
  { aliases: ['delhi', 'agra', 'jaipur', 'kashmir', 'srinagar', 'ladakh', 'manali', 'shimla', 'india'], lat: 28.61, lng: 77.21, country: 'India', isBangladesh: false },
  { aliases: ['mumbai', 'goa', 'kerala', 'bengaluru', 'chennai'], lat: 19.08, lng: 72.88, country: 'India', isBangladesh: false },

  // ── East Asia & Middle East ──
  { aliases: ['tokyo', 'kyoto', 'osaka', 'japan', 'hokkaido'], lat: 35.68, lng: 139.69, country: 'Japan', isBangladesh: false },
  { aliases: ['seoul', 'busan', 'jeju', 'korea', 'south korea'], lat: 37.57, lng: 126.98, country: 'South Korea', isBangladesh: false },
  { aliases: ['beijing', 'shanghai', 'china', 'hong kong'], lat: 31.23, lng: 121.47, country: 'China', isBangladesh: false },
  { aliases: ['dubai', 'abu dhabi', 'uae', 'emirates'], lat: 25.20, lng: 55.27, country: 'UAE', isBangladesh: false },
  { aliases: ['doha', 'qatar'], lat: 25.29, lng: 51.53, country: 'Qatar', isBangladesh: false },
  { aliases: ['mecca', 'makkah', 'medina', 'jeddah', 'riyadh', 'saudi'], lat: 21.42, lng: 39.83, country: 'Saudi Arabia', isBangladesh: false },
  { aliases: ['istanbul', 'cappadocia', 'antalya', 'turkey', 'türkiye'], lat: 41.01, lng: 28.98, country: 'Turkey', isBangladesh: false },
  { aliases: ['cairo', 'egypt', 'luxor'], lat: 30.04, lng: 31.24, country: 'Egypt', isBangladesh: false },

  // ── Europe ──
  { aliases: ['london', 'uk', 'united kingdom', 'edinburgh', 'manchester'], lat: 51.51, lng: -0.13, country: 'United Kingdom', isBangladesh: false },
  { aliases: ['paris', 'france', 'nice', 'lyon'], lat: 48.86, lng: 2.35, country: 'France', isBangladesh: false },
  { aliases: ['rome', 'venice', 'milan', 'florence', 'dolomites', 'italy'], lat: 41.90, lng: 12.50, country: 'Italy', isBangladesh: false },
  { aliases: ['switzerland', 'swiss alps', 'zurich', 'interlaken', 'geneva', 'lucerne'], lat: 46.82, lng: 8.23, country: 'Switzerland', isBangladesh: false },
  { aliases: ['santorini', 'athens', 'mykonos', 'greece'], lat: 36.39, lng: 25.46, country: 'Greece', isBangladesh: false },
  { aliases: ['spain', 'barcelona', 'madrid', 'seville'], lat: 41.39, lng: 2.17, country: 'Spain', isBangladesh: false },
  { aliases: ['germany', 'berlin', 'munich', 'frankfurt'], lat: 52.52, lng: 13.41, country: 'Germany', isBangladesh: false },
  { aliases: ['amsterdam', 'netherlands'], lat: 52.37, lng: 4.90, country: 'Netherlands', isBangladesh: false },
  { aliases: ['iceland', 'reykjavik'], lat: 64.15, lng: -21.94, country: 'Iceland', isBangladesh: false },
  { aliases: ['norway', 'oslo', 'sweden', 'stockholm', 'finland', 'helsinki'], lat: 59.91, lng: 10.75, country: 'Norway', isBangladesh: false },

  // ── Americas & Oceania ──
  { aliases: ['new york', 'nyc', 'boston', 'washington', 'miami', 'usa', 'united states'], lat: 40.71, lng: -74.01, country: 'USA', isBangladesh: false },
  { aliases: ['los angeles', 'san francisco', 'las vegas', 'seattle', 'california'], lat: 34.05, lng: -118.24, country: 'USA', isBangladesh: false },
  { aliases: ['banff', 'vancouver', 'toronto', 'montreal', 'canada'], lat: 51.18, lng: -115.57, country: 'Canada', isBangladesh: false },
  { aliases: ['mexico', 'cancun'], lat: 21.16, lng: -86.85, country: 'Mexico', isBangladesh: false },
  { aliases: ['brazil', 'rio', 'peru', 'machu picchu', 'argentina'], lat: -22.91, lng: -43.17, country: 'Brazil', isBangladesh: false },
  { aliases: ['sydney', 'melbourne', 'australia', 'gold coast'], lat: -33.87, lng: 151.21, country: 'Australia', isBangladesh: false },
  { aliases: ['new zealand', 'auckland', 'queenstown'], lat: -45.03, lng: 168.66, country: 'New Zealand', isBangladesh: false },
];

export function resolveDestinationCoords(destination: string): GeoPoint | null {
  const lower = destination.trim().toLowerCase();
  if (!lower) return null;
  for (const place of PLACES) {
    if (place.aliases.some((alias) => lower.includes(alias))) {
      return {
        lat: place.lat,
        lng: place.lng,
        country: place.country,
        isBangladesh: place.isBangladesh,
      };
    }
  }
  return null;
}

// Equirectangular projection onto 1000x500 World SVG
export function projectWorld(lat: number, lng: number): [number, number] {
  const x = ((lng + 180) / 360) * 1000;
  const y = ((90 - lat) / 180) * 500;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

// Geographic projection onto 500x560 Bangladesh SVG (lng 87.8..92.9, lat 20.4..26.8)
export function projectBangladesh(lat: number, lng: number): [number, number] {
  const x = ((lng - 87.8) / 5.1) * 500;
  const y = ((26.8 - lat) / 6.4) * 560;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

function toSvgPath(coords: [number, number][], projector: (lat: number, lng: number) => [number, number]): string {
  return (
    coords
      .map(([lat, lng], idx) => {
        const [x, y] = projector(lat, lng);
        return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
      })
      .join(' ') + ' Z'
  );
}

// Simplified geographically-accurate continent polygons ([lat, lng])
const WORLD_POLYGONS: [number, number][][] = [
  // North America
  [[70,-165],[71,-135],[68,-100],[60,-80],[53,-56],[45,-62],[41,-70],[35,-75],[25,-80],[30,-85],[26,-97],[19,-96],[15,-88],[9,-79],[15,-93],[22,-106],[32,-117],[40,-124],[49,-125],[58,-137],[61,-150],[55,-162],[65,-168]],
  // Greenland
  [[82,-35],[76,-18],[65,-38],[60,-45],[68,-54],[78,-70],[83,-50]],
  // South America
  [[11,-75],[10,-62],[5,-52],[0,-50],[-6,-35],[-15,-39],[-23,-43],[-34,-53],[-42,-65],[-54,-68],[-52,-75],[-40,-74],[-18,-71],[-5,-81],[4,-77]],
  // Europe
  [[70,28],[68,15],[60,5],[58,10],[54,14],[54,8],[51,2],[48,-5],[43,-9],[36,-6],[37,0],[43,3],[44,9],[40,18],[45,14],[40,20],[37,24],[41,29],[46,30],[45,38],[52,42],[60,32],[66,40],[70,40]],
  // UK & Ireland
  [[58,-5],[57,-2],[51,1],[50,-5],[54,-3]],
  // Africa
  [[37,10],[32,15],[31,32],[22,37],[12,44],[11,51],[2,45],[-10,40],[-25,33],[-34,25],[-34,18],[-22,14],[-6,12],[4,9],[5,-5],[14,-17],[28,-13],[35,-6]],
  // Madagascar
  [[-12,49],[-16,50],[-25,47],[-25,44],[-16,44]],
  // Asia
  [[72,60],[73,105],[70,145],[66,178],[60,165],[52,140],[43,132],[38,128],[35,126],[40,122],[31,122],[22,114],[16,108],[10,105],[1,104],[7,100],[15,97],[22,92],[21,88],[16,81],[8,77],[20,72],[25,66],[25,56],[16,53],[13,44],[28,35],[36,36],[41,29],[42,41],[47,48],[55,60],[66,60]],
  // Sri Lanka
  [[9.8,80.0],[7.5,81.8],[6.0,80.7],[7.5,79.8]],
  // Japan
  [[44,145],[41,141],[35,140],[33,130],[37,137],[41,140]],
  // Indonesia / Sumatra-Java-Borneo simplified
  [[5,95],[-5,105],[-8,115],[-6,106],[1,102]],
  [[6,117],[1,119],[-3,116],[-2,110],[3,112]],
  // Australia
  [[-12,131],[-12,136],[-16,141],[-11,142],[-20,149],[-28,153],[-38,148],[-38,140],[-32,132],[-35,115],[-22,114],[-16,123]],
  // New Zealand
  [[-35,173],[-38,178],[-41,175],[-46,167],[-42,171]],
];

// Geographically-accurate simplified Bangladesh boundary ([lat, lng])
const BANGLADESH_POLYGON: [number, number][] = [
  [26.63, 88.40], // Panchagarh / Tetulia
  [26.35, 89.05], // Lalmonirhat
  [25.95, 89.82], // Kurigram
  [25.22, 90.05], // Sherpur
  [25.18, 91.15], // Sunamganj / Tanguar Haor
  [25.18, 92.25], // Sylhet / Jaflong
  [24.45, 92.20], // Moulvibazar
  [24.10, 91.45], // Habiganj / Brahmanbaria
  [23.75, 91.25], // Comilla
  [23.02, 91.55], // Feni
  [23.65, 92.25], // Sajek / Khagrachari
  [22.75, 92.42], // Rangamati
  [21.65, 92.60], // Bandarban / Alikadam
  [20.85, 92.32], // Teknaf
  [21.42, 91.95], // Cox's Bazar
  [22.35, 91.75], // Chattogram
  [22.80, 91.45], // Sandwip coast
  [22.40, 90.80], // Noakhali / Bhola
  [21.82, 90.12], // Kuakata
  [21.75, 89.10], // Sundarbans
  [22.85, 88.90], // Satkhira / Jashore
  [24.10, 88.55], // Kushtia / Rajshahi
  [24.65, 88.05], // Chapainawabganj
  [25.65, 88.45], // Dinajpur
  [26.15, 88.15], // Thakurgaon
];

export const WORLD_PATHS = WORLD_POLYGONS.map((poly) => toSvgPath(poly, projectWorld));
export const BANGLADESH_PATH = toSvgPath(BANGLADESH_POLYGON, projectBangladesh);

// Reference city labels for Bangladesh map context
export const BD_REFERENCE_CITIES: { name: string; lat: number; lng: number }[] = [
  { name: 'Dhaka', lat: 23.81, lng: 90.41 },
  { name: 'Sylhet', lat: 24.90, lng: 91.87 },
  { name: 'Chattogram', lat: 22.36, lng: 91.78 },
  { name: 'Khulna', lat: 22.84, lng: 89.54 },
  { name: 'Rajshahi', lat: 24.37, lng: 88.60 },
  { name: "Cox's Bazar", lat: 21.43, lng: 92.01 },
];
