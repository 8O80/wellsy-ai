import { Client } from '@googlemaps/google-maps-services-js';

// Lazy loading of API key - check when functions are called, not at module load time
const getGoogleMapsApiKey = (): string => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    console.warn('GOOGLE_MAPS_API_KEY not set - maps features will be limited');
    throw new Error('Google Maps API key not configured');
  }
  return apiKey;
};

const mapsClient = new Client({});

export interface LocationResult {
  lat: number;
  lng: number;
  postalCode?: string;
  formattedAddress?: string;
}

export const resolveLocation = async (
  input: string | { postalCode?: string; lat?: number; lng?: number }
): Promise<LocationResult> => {
  const GOOGLE_MAPS_API_KEY = getGoogleMapsApiKey();

  try {
    // If lat/lng provided, return as-is
    if (typeof input === 'object' && input.lat && input.lng) {
      return {
        lat: input.lat,
        lng: input.lng,
        postalCode: input.postalCode,
      };
    }

    // Geocode the input
    const geocodeResponse = await mapsClient.geocode({
      params: {
        address: typeof input === 'string' ? input : input.postalCode || '',
        key: GOOGLE_MAPS_API_KEY,
      },
    });

    if (geocodeResponse.data.results.length === 0) {
      throw new Error('Location not found');
    }

    const result = geocodeResponse.data.results[0];
    const location = result.geometry.location;

    // Extract postal code
    let postalCode: string | undefined;
    const postalComponent = result.address_components.find(
      (comp) => comp.types.includes('postal_code')
    );
    if (postalComponent) {
      postalCode = postalComponent.long_name;
    }

    return {
      lat: location.lat,
      lng: location.lng,
      postalCode,
      formattedAddress: result.formatted_address,
    };
  } catch (error: any) {
    console.error('Geocoding error:', error);
    
    // Check if it's a 403 error (API not enabled)
    if (error.response?.status === 403 || error.response?.data?.status === 'REQUEST_DENIED') {
      const errorMessage = error.response?.data?.error_message || 'Google Maps API is not enabled';
      throw new Error(`Google Maps API Error: ${errorMessage}. Please enable the Geocoding API in Google Cloud Console.`);
    }
    
    // Check if it's a 400 error (invalid request)
    if (error.response?.status === 400) {
      throw new Error('Invalid location provided. Please provide a valid address or postal code.');
    }
    
    // Generic error
    throw new Error('Failed to resolve location. Please try again with a different address or postal code.');
  }
};

export interface ClinicSearchResult {
  id?: string; // MongoDB _id (if saved to database)
  placeId: string;
  name: string;
  address: string;
  location: { lat: number; lng: number };
  rating?: number;
  phoneNumber?: string;
  website?: string;
  types?: string[];
  openingHours?: {
    weekday_text?: string[];
    [key: string]: any;
  };
}

// Helper function to get place details including opening hours
const getPlaceDetails = async (placeId: string, apiKey: string): Promise<any> => {
  try {
    const detailsResponse = await mapsClient.placeDetails({
      params: {
        place_id: placeId,
        fields: ['opening_hours', 'formatted_phone_number', 'website'],
        key: apiKey,
      },
    });

    return detailsResponse.data.result;
  } catch (error) {
    console.error('Error fetching place details:', error);
    return null;
  }
};

export const searchClinics = async (
  location: { lat: number; lng: number },
  radius: number = 5000 // meters
): Promise<ClinicSearchResult[]> => {
  const GOOGLE_MAPS_API_KEY = getGoogleMapsApiKey();

  try {
    const response = await mapsClient.placesNearby({
      params: {
        location: `${location.lat},${location.lng}`,
        radius,
        type: 'doctor', // or 'hospital', 'pharmacy', etc.
        key: GOOGLE_MAPS_API_KEY,
      },
    });

    const places = response.data.results || [];

    // Limit to only 3 clinics
    const limitedPlaces = places.slice(0, 3);

    // Fetch details for each place (including opening hours) - only 3 clinics
    const placesWithDetails = await Promise.all(
      limitedPlaces.map(async (place) => {
        const details = await getPlaceDetails(place.place_id, GOOGLE_MAPS_API_KEY);
        
        return {
          id: place.place_id,
          placeId: place.place_id,
          name: place.name || 'Unknown',
          address: place.vicinity || place.formatted_address || '',
          location: {
            lat: place.geometry?.location?.lat || 0,
            lng: place.geometry?.location?.lng || 0,
          },
          rating: place.rating,
          phoneNumber: details?.formatted_phone_number || place.phone_number,
          website: details?.website || place.website,
          types: place.types,
          openingHours: details?.opening_hours || undefined,
        };
      })
    );

    return placesWithDetails;
  } catch (error: any) {
    console.error('Places search error:', error);
    
    // Check if it's a 403 error (API not enabled)
    if (error.response?.status === 403 || error.response?.data?.status === 'REQUEST_DENIED') {
      const errorMessage = error.response?.data?.error_message || 'Google Maps API is not enabled';
      throw new Error(`Google Maps API Error: ${errorMessage}. Please enable the Places API in Google Cloud Console.`);
    }
    
    // Check if it's a 400 error (invalid request)
    if (error.response?.status === 400) {
      throw new Error('Invalid location provided for clinic search.');
    }
    
    // Generic error
    throw new Error('Failed to search clinics. Please try again.');
  }
};
