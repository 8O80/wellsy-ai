"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { updateUserProfile } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import type { UserProfile } from "@/types";
import { X } from "lucide-react";

interface ProfileFormProps {
  initialProfile: UserProfile;
}

export function ProfileForm({ initialProfile }: ProfileFormProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const getYearOfBirth = () => {
    if (initialProfile.dateOfBirth) {
      return new Date(initialProfile.dateOfBirth).getFullYear().toString();
    }
    if (initialProfile.age) {
      return (new Date().getFullYear() - initialProfile.age).toString();
    }
    return "";
  };

  const commonAllergies = [
    "Peanuts",
    "Penicillin",
    "Shellfish",
    "Eggs",
    "Dairy",
    "Soy",
    "Wheat",
    "Tree Nuts",
    "Latex",
    "Iodine",
    "Aspirin",
    "Sulfa Drugs",
  ];

  const commonMedications = [
    "Aspirin",
    "Metformin",
    "Lisinopril",
    "Atorvastatin",
    "Levothyroxine",
    "Amlodipine",
    "Metoprolol",
    "Omeprazole",
    "Losartan",
    "Albuterol",
    "Gabapentin",
    "Sertraline",
  ];

  const commonMedicalHistory = [
    "Hypertension",
    "Diabetes",
    "Asthma",
    "Heart Disease",
    "High Cholesterol",
    "Arthritis",
    "Depression",
    "Anxiety",
    "COPD",
    "Osteoporosis",
    "Thyroid Disease",
    "Kidney Disease",
  ];

  const [selectedAllergies, setSelectedAllergies] = useState<string[]>(
    initialProfile.allergies || []
  );
  const [customAllergy, setCustomAllergy] = useState("");

  const [selectedMedications, setSelectedMedications] = useState<string[]>(
    initialProfile.medications || []
  );
  const [customMedication, setCustomMedication] = useState("");

  const [selectedMedicalHistory, setSelectedMedicalHistory] = useState<string[]>(
    initialProfile.medicalHistory || []
  );
  const [customMedicalHistory, setCustomMedicalHistory] = useState("");

  const [formData, setFormData] = useState({
    firstName: initialProfile.firstName || "",
    lastName: initialProfile.lastName || "",
    yearOfBirth: getYearOfBirth(),
    dateOfBirth: initialProfile.dateOfBirth ? new Date(initialProfile.dateOfBirth).toISOString().split("T")[0] : "",
    phoneNumber: initialProfile.phoneNumber || "",
    emergencyContact: {
      name: initialProfile.emergencyContact?.name || "",
      phone: initialProfile.emergencyContact?.phone || "",
      relationship: initialProfile.emergencyContact?.relationship || "",
    },
  });

  const toggleAllergy = (allergy: string) => {
    if (selectedAllergies.includes(allergy)) {
      setSelectedAllergies(selectedAllergies.filter((a) => a !== allergy));
    } else {
      setSelectedAllergies([...selectedAllergies, allergy]);
    }
  };

  const addCustomAllergy = () => {
    if (customAllergy.trim() && !selectedAllergies.includes(customAllergy.trim())) {
      setSelectedAllergies([...selectedAllergies, customAllergy.trim()]);
      setCustomAllergy("");
    }
  };

  const removeAllergy = (allergy: string) => {
    setSelectedAllergies(selectedAllergies.filter((a) => a !== allergy));
  };

  const toggleMedication = (medication: string) => {
    if (selectedMedications.includes(medication)) {
      setSelectedMedications(selectedMedications.filter((m) => m !== medication));
    } else {
      setSelectedMedications([...selectedMedications, medication]);
    }
  };

  const addCustomMedication = () => {
    if (customMedication.trim() && !selectedMedications.includes(customMedication.trim())) {
      setSelectedMedications([...selectedMedications, customMedication.trim()]);
      setCustomMedication("");
    }
  };

  const removeMedication = (medication: string) => {
    setSelectedMedications(selectedMedications.filter((m) => m !== medication));
  };

  const toggleMedicalHistory = (history: string) => {
    if (selectedMedicalHistory.includes(history)) {
      setSelectedMedicalHistory(selectedMedicalHistory.filter((h) => h !== history));
    } else {
      setSelectedMedicalHistory([...selectedMedicalHistory, history]);
    }
  };

  const addCustomMedicalHistory = () => {
    if (customMedicalHistory.trim() && !selectedMedicalHistory.includes(customMedicalHistory.trim())) {
      setSelectedMedicalHistory([...selectedMedicalHistory, customMedicalHistory.trim()]);
      setCustomMedicalHistory("");
    }
  };

  const removeMedicalHistory = (history: string) => {
    setSelectedMedicalHistory(selectedMedicalHistory.filter((h) => h !== history));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const yearOfBirth = formData.yearOfBirth ? parseInt(formData.yearOfBirth) : undefined;
      const age = yearOfBirth ? new Date().getFullYear() - yearOfBirth : undefined;
      const dateOfBirth = formData.dateOfBirth || (yearOfBirth ? new Date(yearOfBirth, 0, 1).toISOString() : undefined);

      await updateUserProfile({
        firstName: formData.firstName,
        lastName: formData.lastName,
        age: age,
        dateOfBirth: dateOfBirth,
        phoneNumber: formData.phoneNumber || undefined,
        allergies: selectedAllergies,
        medications: selectedMedications,
        medicalHistory: selectedMedicalHistory,
        emergencyContact: formData.emergencyContact.name
          ? formData.emergencyContact
          : undefined,
      });

      toast({
        title: "Profile Updated",
        description: "Your profile has been successfully updated.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update profile",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="glass-card shadow-xl dark:shadow-black/40">
      <CardHeader>
        <CardTitle>Health Profile</CardTitle>
        <CardDescription>
          Manage your health information and preferences
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name</Label>
              <Input
                id="firstName"
                value={formData.firstName}
                onChange={(e) =>
                  setFormData({ ...formData, firstName: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name</Label>
              <Input
                id="lastName"
                value={formData.lastName}
                onChange={(e) =>
                  setFormData({ ...formData, lastName: e.target.value })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="yearOfBirth">Year of Birth</Label>
              <Input
                id="yearOfBirth"
                type="number"
                min="1900"
                max={new Date().getFullYear()}
                value={formData.yearOfBirth}
                onChange={(e) =>
                  setFormData({ ...formData, yearOfBirth: e.target.value })
                }
                placeholder="1990"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone Number</Label>
              <Input
                id="phoneNumber"
                type="tel"
                value={formData.phoneNumber}
                onChange={(e) =>
                  setFormData({ ...formData, phoneNumber: e.target.value })
                }
                placeholder="+1234567890"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="allergies">Allergies</Label>
            <div className="space-y-3">
              {/* Predefined Allergy Options */}
              <div className="flex flex-wrap gap-2">
                {commonAllergies.map((allergy) => (
                  <button
                    key={allergy}
                    type="button"
                    onClick={() => toggleAllergy(allergy)}
                    className={`px-4 py-2 rounded-2xl text-sm font-medium transition-all duration-200 ${
                      selectedAllergies.includes(allergy)
                        ? "bg-primary text-primary-foreground shadow-md"
                        : "bg-muted text-muted-foreground hover:bg-muted/80 border border-input"
                    }`}
                  >
                    {allergy}
                  </button>
                ))}
              </div>

              {/* Selected Allergies Display */}
              {selectedAllergies.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {selectedAllergies.map((allergy) => (
                    <Badge
                      key={allergy}
                      variant="secondary"
                      className="px-3 py-1.5 rounded-2xl text-sm flex items-center gap-2 bg-primary/10 text-primary border-primary/20"
                    >
                      {allergy}
                      <button
                        type="button"
                        onClick={() => removeAllergy(allergy)}
                        className="ml-1 hover:bg-primary/20 rounded-full p-0.5 transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}

              {/* Custom Allergy Input */}
              <div className="flex gap-2">
                <Input
                  id="customAllergy"
                  value={customAllergy}
                  onChange={(e) => setCustomAllergy(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomAllergy();
                    }
                  }}
                  placeholder="Add custom allergy..."
                  className="flex-1"
                />
                <Button
                  type="button"
                  onClick={addCustomAllergy}
                  disabled={!customAllergy.trim()}
                  variant="outline"
                  className="rounded-2xl"
                >
                  Add
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="medications">Current Medications</Label>
            <div className="space-y-3">
              {/* Predefined Medication Options */}
              <div className="flex flex-wrap gap-2">
                {commonMedications.map((medication) => (
                  <button
                    key={medication}
                    type="button"
                    onClick={() => toggleMedication(medication)}
                    className={`px-4 py-2 rounded-2xl text-sm font-medium transition-all duration-200 ${
                      selectedMedications.includes(medication)
                        ? "bg-primary text-primary-foreground shadow-md"
                        : "bg-muted text-muted-foreground hover:bg-muted/80 border border-input"
                    }`}
                  >
                    {medication}
                  </button>
                ))}
              </div>

              {/* Selected Medications Display */}
              {selectedMedications.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {selectedMedications.map((medication) => (
                    <Badge
                      key={medication}
                      variant="secondary"
                      className="px-3 py-1.5 rounded-2xl text-sm flex items-center gap-2 bg-primary/10 text-primary border-primary/20"
                    >
                      {medication}
                      <button
                        type="button"
                        onClick={() => removeMedication(medication)}
                        className="ml-1 hover:bg-primary/20 rounded-full p-0.5 transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}

              {/* Custom Medication Input */}
              <div className="flex gap-2">
                <Input
                  id="customMedication"
                  value={customMedication}
                  onChange={(e) => setCustomMedication(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomMedication();
                    }
                  }}
                  placeholder="Add custom medication..."
                  className="flex-1"
                />
                <Button
                  type="button"
                  onClick={addCustomMedication}
                  disabled={!customMedication.trim()}
                  variant="outline"
                  className="rounded-2xl"
                >
                  Add
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="medicalHistory">Medical History</Label>
            <div className="space-y-3">
              {/* Predefined Medical History Options */}
              <div className="flex flex-wrap gap-2">
                {commonMedicalHistory.map((history) => (
                  <button
                    key={history}
                    type="button"
                    onClick={() => toggleMedicalHistory(history)}
                    className={`px-4 py-2 rounded-2xl text-sm font-medium transition-all duration-200 ${
                      selectedMedicalHistory.includes(history)
                        ? "bg-primary text-primary-foreground shadow-md"
                        : "bg-muted text-muted-foreground hover:bg-muted/80 border border-input"
                    }`}
                  >
                    {history}
                  </button>
                ))}
              </div>

              {/* Selected Medical History Display */}
              {selectedMedicalHistory.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {selectedMedicalHistory.map((history) => (
                    <Badge
                      key={history}
                      variant="secondary"
                      className="px-3 py-1.5 rounded-2xl text-sm flex items-center gap-2 bg-primary/10 text-primary border-primary/20"
                    >
                      {history}
                      <button
                        type="button"
                        onClick={() => removeMedicalHistory(history)}
                        className="ml-1 hover:bg-primary/20 rounded-full p-0.5 transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}

              {/* Custom Medical History Input */}
              <div className="flex gap-2">
                <Input
                  id="customMedicalHistory"
                  value={customMedicalHistory}
                  onChange={(e) => setCustomMedicalHistory(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomMedicalHistory();
                    }
                  }}
                  placeholder="Add custom medical history..."
                  className="flex-1"
                />
                <Button
                  type="button"
                  onClick={addCustomMedicalHistory}
                  disabled={!customMedicalHistory.trim()}
                  variant="outline"
                  className="rounded-2xl"
                >
                  Add
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t pt-4">
            <Label>Emergency Contact</Label>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ecName">Name</Label>
                <Input
                  id="ecName"
                  value={formData.emergencyContact.name}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      emergencyContact: {
                        ...formData.emergencyContact,
                        name: e.target.value,
                      },
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ecPhone">Phone</Label>
                <Input
                  id="ecPhone"
                  type="tel"
                  value={formData.emergencyContact.phone}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      emergencyContact: {
                        ...formData.emergencyContact,
                        phone: e.target.value,
                      },
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ecRelationship">Relationship</Label>
                <Input
                  id="ecRelationship"
                  value={formData.emergencyContact.relationship}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      emergencyContact: {
                        ...formData.emergencyContact,
                        relationship: e.target.value,
                      },
                    })
                  }
                  placeholder="Spouse, Parent, etc."
                />
              </div>
            </div>
          </div>

          <Button type="submit" disabled={loading}>
            {loading ? "Saving..." : "Save Changes"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
