import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function CareerGuidance() {
  const [resume, setResume] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<
    { role: string; reason: string }[]
  >([]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setResume(file);
      setLoading(true);

      // Simulate resume analysis
      setTimeout(() => {
        const sampleSuggestions = [
          {
            role: "Frontend Developer",
            reason: "Strong skills in React, JavaScript, and UI design.",
          },
          {
            role: "Data Scientist",
            reason: "Experience with Python, ML models, and data analysis.",
          },
          {
            role: "Cloud Engineer",
            reason: "Knowledge of AWS, DevOps, and deployment pipelines.",
          },
        ];

        // Pick 3 random roles
        const shuffled = sampleSuggestions.sort(() => 0.5 - Math.random());
        setSuggestions(shuffled.slice(0, 3));
        setLoading(false);
      }, 2000);
    }
  };

  return (
    <div className="p-8">
      <Card className="max-w-2xl mx-auto shadow-xl">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-center">
            Career Guidance
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-center text-gray-600">
            Upload your resume and get career suggestions based on your skills.
          </p>

          <input
            type="file"
            accept=".pdf,.doc,.docx"
            onChange={handleFileUpload}
            className="block w-full text-sm text-gray-600 border border-gray-300 rounded-lg cursor-pointer focus:outline-none"
          />

          {resume && <p className="text-sm text-center">Uploaded: {resume.name}</p>}

          {loading && <p className="text-center text-blue-500">🔍 Analyzing your resume...</p>}

          {!loading && suggestions.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-center">Suggested Career Paths:</h2>
              {suggestions.map((s, index) => (
                <Card key={index} className="bg-gray-50 border">
                  <CardContent className="p-4">
                    <h3 className="font-bold">{s.role}</h3>
                    <p className="text-sm text-gray-600">{s.reason}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
