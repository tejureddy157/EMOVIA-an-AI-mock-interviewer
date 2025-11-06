import { Compass, FileText } from "lucide-react";
import { Link } from "react-router-dom";

const services = [
  {
    icon: <Compass className="h-14 w-14 text-green-600" />,
    title: "Career Guidance",
    desc: "Receive personalized advice to choose the right career path and grow with confidence.",
    link: "/career-guidance",
  },
  {
    icon: <FileText className="h-14 w-14 text-purple-600" />,
    title: "ATS-Friendly Resume Builder",
    desc: "Create an ATS-optimized resume that highlights your skills effectively and passes automated screenings.",
    link: "/services/ats-resume-builder", // ✅ Added working link
  },
];

export default function Services() {
  return (
    <div className="min-h-screen bg-gray-50 py-16 px-6">
      {/* Page Title */}
      <h1 className="text-4xl font-bold text-center mb-12 text-gray-900">
        Our Services
      </h1>

      {/* Service Cards Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-10 max-w-6xl mx-auto">
        {services.map((service, idx) => (
          <Link
            to={service.link}
            key={idx}
            className="group block bg-white p-8 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 hover:bg-gradient-to-b from-gray-50 to-white"
          >
            <div className="flex flex-col items-start">
              <div className="mb-4 transition-transform group-hover:scale-110">
                {service.icon}
              </div>
              <h2 className="text-xl font-semibold text-gray-900">
                {service.title}
              </h2>
              <p className="text-gray-600 mt-2 leading-relaxed">{service.desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
