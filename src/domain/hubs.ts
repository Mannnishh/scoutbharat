export const hubs = [
  { code: "imphal", city: "Imphal", state: "MN", name: "Manipur", district: "Imphal West" },
  { code: "kozhikode", city: "Kozhikode", state: "KL", name: "Kerala", district: "Kozhikode" },
  { code: "panaji", city: "Panaji", state: "GA", name: "Goa", district: "North Goa" },
  { code: "kolkata", city: "Kolkata", state: "WB", name: "West Bengal", district: "Kolkata" },
  { code: "ranchi", city: "Ranchi", state: "JH", name: "Jharkhand", district: "Ranchi" },
  { code: "malappuram", city: "Malappuram", state: "KL", name: "Kerala", district: "Malappuram" },
  { code: "margao", city: "Margao", state: "GA", name: "Goa", district: "South Goa" },
  { code: "gumla", city: "Gumla", state: "JH", name: "Jharkhand", district: "Gumla" },
] as const;

export function hubLabel(state: string, district: string | null) {
  const hub = hubs.find((value) => value.state === state && value.district === district);
  return hub ? hub.city + ", " + hub.name : "District practice";
}
