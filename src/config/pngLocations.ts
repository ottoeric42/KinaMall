export interface PngProvinceOption {
  province: string;
  towns: readonly string[];
}

export const PNG_PROVINCES_AND_TOWNS: readonly PngProvinceOption[] = [
  {
    province: 'National Capital District',
    towns: ['Port Moresby', 'Boroko', 'Waigani', 'Gerehu', 'Gordons', 'Hohola', 'Konedobu'],
  },
  {
    province: 'Central',
    towns: ['Kwikila', 'Kupiano', 'Sogeri', 'Bereina'],
  },
  {
    province: 'Morobe',
    towns: ['Lae', 'Bulolo', 'Wau', 'Finschhafen'],
  },
  {
    province: 'Eastern Highlands',
    towns: ['Goroka', 'Kainantu', 'Aiyura'],
  },
  {
    province: 'Western Highlands',
    towns: ['Mount Hagen', 'Baiyer'],
  },
  {
    province: 'Jiwaka',
    towns: ['Banz', 'Minj', 'Kudjip'],
  },
  {
    province: 'Chimbu (Simbu)',
    towns: ['Kundiawa', 'Kerowagi', 'Chuave'],
  },
  {
    province: 'Southern Highlands',
    towns: ['Mendi', 'Ialibu', 'Pangia'],
  },
  {
    province: 'Hela',
    towns: ['Tari', 'Komo', 'Koroba'],
  },
  {
    province: 'Enga',
    towns: ['Wabag', 'Porgera', 'Wapenamanda'],
  },
  {
    province: 'Madang',
    towns: ['Madang', 'Bogia', 'Saidor'],
  },
  {
    province: 'East Sepik',
    towns: ['Wewak', 'Maprik', 'Angoram'],
  },
  {
    province: 'West Sepik (Sandaun)',
    towns: ['Vanimo', 'Aitape', 'Telefomin'],
  },
  {
    province: 'East New Britain',
    towns: ['Kokopo', 'Rabaul', 'Kerevat'],
  },
  {
    province: 'West New Britain',
    towns: ['Kimbe', 'Bialla'],
  },
  {
    province: 'New Ireland',
    towns: ['Kavieng', 'Namatanai'],
  },
  {
    province: 'Manus',
    towns: ['Lorengau'],
  },
  {
    province: 'Milne Bay',
    towns: ['Alotau', 'Losuia', 'Samarai'],
  },
  {
    province: 'Northern (Oro)',
    towns: ['Popondetta', 'Kokoda'],
  },
  {
    province: 'Gulf',
    towns: ['Kerema', 'Kikori', 'Ihu'],
  },
  {
    province: 'Western (Fly)',
    towns: ['Daru', 'Kiunga', 'Tabubil', 'Balimo'],
  },
  {
    province: 'Autonomous Region of Bougainville',
    towns: ['Buka', 'Arawa', 'Buin'],
  },
] as const;

export function getTownsForPngProvince(province: string): readonly string[] {
  const normalized = province.trim().toLowerCase();
  if (!normalized) return [];
  const match = PNG_PROVINCES_AND_TOWNS.find(
    (item) => item.province.toLowerCase() === normalized
  );
  return match ? match.towns : [];
}

export function normalizePngProvince(rawProvince: string | undefined | null): string {
  const value = (rawProvince || '').trim();
  if (!value) return '';
  if (value.toUpperCase() === 'NCD') return 'National Capital District';
  const match = PNG_PROVINCES_AND_TOWNS.find(
    (item) => item.province.toLowerCase() === value.toLowerCase()
  );
  return match ? match.province : value;
}

export function isValidPngPhone(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const digits = trimmed.replace(/\D/g, '');
  return /^[+\d\s().-]{7,24}$/.test(trimmed) && digits.length >= 7 && digits.length <= 15;
}
