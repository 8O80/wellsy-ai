import { searchClinics as mapsSearchClinics, ClinicSearchResult } from '../../integrations/maps';
import { Clinic } from '../../db/Clinic';

export const searchClinicsTool = async (args: {
  lat: number;
  lng: number;
  radius?: number;
}): Promise<ClinicSearchResult[]> => {
  const { lat, lng, radius = 5000 } = args;

  // First try to get from database
  const nearbyClinics = await Clinic.find({
    location: {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [lng, lat], // MongoDB uses [lng, lat]
        },
        $maxDistance: radius,
      },
    },
    isActive: true,
  }).limit(3);

  // If we have clinics in DB, return them (limit to 3)
  if (nearbyClinics.length > 0) {
    return nearbyClinics.slice(0, 3).map((clinic) => ({
      _id: clinic._id.toString(), // MongoDB ObjectId as string
      id: clinic._id.toString(), // Also include as 'id' for compatibility
      placeId: clinic.googlePlaceId || clinic._id.toString(),
      name: clinic.name,
      address: clinic.address,
      location: {
        lat: clinic.location.lat,
        lng: clinic.location.lng,
      },
      rating: clinic.rating,
      phoneNumber: clinic.phoneNumber,
      website: clinic.website,
      types: clinic.types,
    }));
  }

  // Otherwise, use Google Places API
  try {
    const results = await mapsSearchClinics({ lat, lng }, radius);
    
    // Save Google Places results to database and return MongoDB IDs
    const savedClinics = await Promise.all(
      results.slice(0, 3).map(async (placeResult) => {
        // Check if clinic already exists by Google Place ID
        let clinic = await Clinic.findOne({ googlePlaceId: placeResult.placeId });
        
        if (!clinic) {
          // Create new clinic in database
          clinic = await Clinic.create({
            googlePlaceId: placeResult.placeId,
            name: placeResult.name,
            address: placeResult.address,
            location: {
              lat: placeResult.location.lat,
              lng: placeResult.location.lng,
            },
            phoneNumber: placeResult.phoneNumber,
            website: placeResult.website,
            rating: placeResult.rating,
            types: placeResult.types,
            isActive: true,
          });
        }
        
        // Return with MongoDB _id (include both id and _id for frontend compatibility)
        return {
          _id: clinic._id.toString(), // MongoDB ObjectId as string
          id: clinic._id.toString(), // Also include as 'id' for compatibility
          placeId: clinic.googlePlaceId || clinic._id.toString(),
          name: clinic.name,
          address: clinic.address,
          location: {
            lat: clinic.location.lat,
            lng: clinic.location.lng,
          },
          rating: clinic.rating,
          phoneNumber: clinic.phoneNumber,
          website: clinic.website,
          types: clinic.types,
          openingHours: placeResult.openingHours, // Include opening hours from Google Places
        };
      })
    );
    
    return savedClinics;
  } catch (error) {
    console.error('Clinic search error:', error);
    // Return empty array if search fails
    return [];
  }
};
