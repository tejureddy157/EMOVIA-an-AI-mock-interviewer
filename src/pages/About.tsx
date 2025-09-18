export default function About() {
  return (
    <div className="min-h-screen bg-gray-50 py-12 px-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <h1 className="text-3xl font-bold mb-6 text-center">About Us</h1>

        <p className="text-gray-700 leading-relaxed">
          Our AI Mock Interview platform helps job seekers prepare for real-world
          interviews using cutting-edge AI technologies. We provide instant
          feedback on communication, confidence, and technical skills, enabling
          candidates to perform at their best.
        </p>

        <h2 className="text-2xl font-semibold mt-8">Our Mission</h2>
        <p className="text-gray-700">
          To empower candidates with AI-driven insights and make interview
          preparation accessible to everyone.
        </p>

        <h2 className="text-2xl font-semibold mt-8">Technologies We Use</h2>
        <ul className="list-disc pl-6 text-gray-700 space-y-1">
          <li>React + TypeScript</li>
          <li>Tailwind CSS</li>
          <li>Firebase for hosting & authentication</li>
          <li>TensorFlow Lite for real-time AI analysis</li>
        </ul>

        <h2 className="text-2xl font-semibold mt-8">Our Team</h2>
        <p className="text-gray-700">
          A passionate group of developers and AI enthusiasts working to
          transform interview preparation.
        </p>
      </div>
    </div>
  );
}
