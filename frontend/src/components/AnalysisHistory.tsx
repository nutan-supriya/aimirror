import React, { useEffect, useState } from "react";
import { getCustomerSessions, type AnalysisSessionResponse } from "../api/analysisSessions";

interface AnalysisHistoryProps {
  customerId: string;
}

export const AnalysisHistory: React.FC<AnalysisHistoryProps> = ({ customerId }) => {
  const [sessions, setSessions] = useState<AnalysisSessionResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadHistory() {
      try {
        setLoading(true);
        const data = await getCustomerSessions(customerId);
        setSessions(data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Could not load history.");
      } finally {
        setLoading(false);
      }
    }
    loadHistory();
  }, [customerId]);

  if (loading) return <p>Loading consultation history...</p>;
  if (error) return <div className="warning-banner">{error}</div>;
  if (sessions.length === 0) return <p>No previous consultations found for this client.</p>;

  return (
    <div className="analysis-history">
      <h3>Past Consultations</h3>
      <div className="history-grid">
        {sessions.map((session) => (
          <div key={session.id} className="history-card">
            <h4>{new Date(session.captured_at).toLocaleDateString()}</h4>
            <ul>
              <li><strong>Skin Tone:</strong> {session.skin_tone.toneCategory} ({session.skin_tone.undertone})</li>
              <li><strong>Face Shape:</strong> {session.face_geometry.estimatedShape}</li>
              <li><strong>Lighting Quality:</strong> {session.photo_quality.brightness}%</li>
            </ul>
            <div className="algorithm-versions">
              <small>Models used: {session.algorithm_versions.skin_tone}, {session.algorithm_versions.face_geometry}</small>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};