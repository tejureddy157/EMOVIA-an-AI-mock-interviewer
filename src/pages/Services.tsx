import { Briefcase, Compass, FileText } from "lucide-react";
import { Link } from "react-router-dom";

const services = [
  {
    icon: <Briefcase className="h-8 w-8 text-blue-600" />,
    title: "Interview Preparation",
    desc: "Get ready for interviews with AI-driven mock sessions and instant feedback.",
  },
  {
    icon: <Compass className="h-8 w-8 text-green-600" />,
    title: "Career Guidance",
    desc: "Receive personalized advice to choose the right career path and grow with confidence.",
    link: "/career-guidance",
  },
  {
    icon: <FileText className="h-8 w-8 text-purple-600" />,
    title: "ATS-Friendly Resume Builder",
    desc: "Create an ATS-optimized resume that highlights your skills effectively and passes automated screenings.",
  },
];

export default function Services() {
  return (
    <div className="min-h-screen bg-gray-50 py-12 px-6">
      <h1 className="text-3xl font-bold text-center mb-12">Our Services</h1>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
        {services.map((service, idx) => {
          const content = (
            <div
              key={idx}
              className="bg-white p-6 rounded-2xl shadow-md hover:shadow-lg transition"
            >
              {service.icon}
              <h2 className="text-xl font-semibold mt-4">{service.title}</h2>
              <p className="text-gray-600 mt-2">{service.desc}</p>
            </div>
          );

          // Wrap content in Link if link exists
          return service.link ? (
            <Link to={service.link} key={idx}>
              {content}
            </Link>
          ) : (
            content
          );
        })}
      </div>
    </div>
  );
}
