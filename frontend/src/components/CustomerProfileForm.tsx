import React, { useState } from "react";
import type { CustomerResponse } from "../api/customers";

interface Props {
  onProfileCreated: (customer: CustomerResponse) => void;
}

export const CustomerProfileForm: React.FC<Props> = ({ onProfileCreated }) => {
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    ageRange: "25 – 34",
    language: "English",
    sensitivities: "",
  });

  const [skinGoals, setSkinGoals] = useState<string[]>([]);
  const [hairGoals, setHairGoals] = useState<string[]>([]);
  const [processingConsent, setProcessingConsent] = useState(false);
  const [storageConsent, setStorageConsent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const toggleArrayItem = (setter: React.Dispatch<React.SetStateAction<string[]>>, item: string) => {
    setter((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!processingConsent) return;
    setIsLoading(true);

    // Map the UI dropdown strings to the exact literal strings the backend expects
    const ageMap: Record<string, string> = {
      "Under 18": "under_18",
      "18 – 24": "18_24",
      "25 – 34": "25_34",
      "35 – 44": "35_44",
      "45 – 54": "45_54",
      "55+": "55_plus"
    };

    try {
      const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
      const response = await fetch(`${API_BASE_URL}/customers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          phone: formData.phone,
          email: formData.email,
          age_range: ageMap[formData.ageRange] || "25_34",
          preferred_language: formData.language,
          skin_goals: skinGoals,
          hair_goals: hairGoals,
          known_sensitivities: formData.sensitivities.split(",").map((s) => s.trim()).filter(Boolean),
          
          // Fixed field names to match the backend missing error exactly
          consent_photo_processing: processingConsent,
          consent_photo_storage: storageConsent,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        console.error("Backend Error Data:", errorData);
        const errorMessage = errorData?.detail 
          ? JSON.stringify(errorData.detail) 
          : "Server rejected the request.";
        throw new Error(errorMessage);
      }
      
      const customer = await response.json();
      onProfileCreated(customer);
    } catch (error: unknown) {
      console.error(error);
      const message =
        error instanceof Error ? error.message : "An unexpected error occurred.";
      alert(`Backend Error: ${message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="profile-form-container">
      <div className="profile-form-header">
        <h2>Client Consultation Profile</h2>
        <p>Enter customer details to personalize cosmetic recommendations.</p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="form-section">
          <h3>Personal Details</h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Full Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Phone Number *</label>
              <input
                type="tel"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Email (Optional)</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Age Range</label>
              <select
                value={formData.ageRange}
                onChange={(e) => setFormData({ ...formData, ageRange: e.target.value })}
              >
                <option>Under 18</option>
                <option>18 – 24</option>
                <option>25 – 34</option>
                <option>35 – 44</option>
                <option>45 – 54</option>
                <option>55+</option>
              </select>
            </div>
            <div className="form-group">
              <label>Preferred Language</label>
              <select
                value={formData.language}
                onChange={(e) => setFormData({ ...formData, language: e.target.value })}
              >
                <option>English</option>
                <option>Hindi</option>
              </select>
            </div>
          </div>
        </div>

        <div className="form-section">
          <h3>Beauty Goals & Sensitivities</h3>
          <div className="form-grid">
            <div className="form-group full-width">
              <label>Skin Consultation Focus</label>
              <div className="checkbox-pill-group">
                {["Hydration", "Radiance", "Texture Smoothing", "Tone Balance", "Barrier Support"].map((goal) => (
                  <label key={goal} className={`checkbox-pill-label ${skinGoals.includes(goal) ? "selected" : ""}`}>
                    <input type="checkbox" checked={skinGoals.includes(goal)} onChange={() => toggleArrayItem(setSkinGoals, goal)} />
                    {goal}
                  </label>
                ))}
              </div>
            </div>
            
            <div className="form-group full-width">
              <label>Hair Goals</label>
              <div className="checkbox-pill-group">
                {["Volume", "Moisture", "Scalp Care", "Shine", "Frizz Control"].map((goal) => (
                  <label key={goal} className={`checkbox-pill-label ${hairGoals.includes(goal) ? "selected" : ""}`}>
                    <input type="checkbox" checked={hairGoals.includes(goal)} onChange={() => toggleArrayItem(setHairGoals, goal)} />
                    {goal}
                  </label>
                ))}
              </div>
            </div>

            <div className="form-group full-width">
              <label>Known Sensitivities (comma separated)</label>
              <input
                type="text"
                placeholder="e.g. Fragrance, Retinol, Nuts"
                value={formData.sensitivities}
                onChange={(e) => setFormData({ ...formData, sensitivities: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <h3>Consent & Privacy Controls</h3>
          <div className="privacy-group">
            <label className="privacy-label">
              <input
                type="checkbox"
                required
                checked={processingConsent}
                onChange={(e) => setProcessingConsent(e.target.checked)}
              />
              <div className="privacy-text">
                <strong>I consent to camera capture and real-time facial feature analysis. *</strong>
                <small>Images are analyzed locally in volatile memory and are not stored by default.</small>
              </div>
            </label>

            <label className="privacy-label">
              <input
                type="checkbox"
                checked={storageConsent}
                onChange={(e) => setStorageConsent(e.target.checked)}
              />
              <div className="privacy-text">
                <strong>Allow encrypted session photograph storage (Optional)</strong>
                <small>Retained exclusively for progress comparison across visits.</small>
              </div>
            </label>
          </div>
        </div>

        <button 
          type="submit" 
          className="submit-btn" 
          disabled={!processingConsent || isLoading}
        >
          {isLoading ? "Preparing Session..." : "Proceed to Camera Consultation"}
        </button>
      </form>
    </div>
  );
};