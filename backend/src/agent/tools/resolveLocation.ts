import { resolveLocation as mapsResolveLocation, LocationResult } from '../../integrations/maps';

export const resolveLocationTool = async (args: {
  postalCode?: string;
  lat?: number;
  lng?: number;
  address?: string;
}): Promise<LocationResult> => {
  const input = args.address || args.postalCode || (args.lat && args.lng ? { lat: args.lat, lng: args.lng, postalCode: args.postalCode } : '');
  
  if (!input) {
    throw new Error('Location input required (postalCode, address, or lat/lng)');
  }

  return mapsResolveLocation(input);
};
