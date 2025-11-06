import { Mail, MapPin, Phone } from "lucide-react";
import { useState } from "react";
import { db } from "../config/firebase.config";
import { collection, addDoc } from "firebase/firestore";

export default function Contact() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [submitted, setSubmitted] = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await addDoc(collection(db, "contacts"), form);
      setSubmitted(true);
      setForm({ name: "", email: "", message: "" });
    } catch {
      alert("Failed to send message. Please try again.");
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6">
      <h1 className="text-3xl font-bold mb-6">Contact Us</h1>

      <div className="grid md:grid-cols-2 gap-8 w-full max-w-4xl">
        {/* Contact Form */}
        <form
          className="bg-white p-6 rounded-2xl shadow-md space-y-4"
          onSubmit={handleSubmit}
        >
          <input
            type="text"
            name="name"
            placeholder="Your Name"
            className="w-full border p-3 rounded-lg"
            value={form.name}
            onChange={handleChange}
            required
          />
          <input
            type="email"
            name="email"
            placeholder="Your Email"
            className="w-full border p-3 rounded-lg"
            value={form.email}
            onChange={handleChange}
            required
          />
          <textarea
            name="message"
            placeholder="Your Message"
            className="w-full border p-3 rounded-lg h-32"
            value={form.message}
            onChange={handleChange}
            required
          ></textarea>
          <button
            type="submit"
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
            disabled={submitted}
          >
            {submitted ? "Message Sent!" : "Send Message"}
          </button>
        </form>

        {/* Contact Info */}
        <div className="bg-white p-6 rounded-2xl shadow-md space-y-6">
          <div className="flex items-center space-x-3">
            <Phone className="text-blue-600" />
            <span>+91 98765 43210</span>
          </div>
          <div className="flex items-center space-x-3">
            <Mail className="text-blue-600" />
            <span>support@aimock.com</span>
          </div>
          <div className="flex items-center space-x-3">
            <MapPin className="text-blue-600" />
            <span>Bangalore, India</span>
          </div>
          <iframe
            className="w-full h-48 rounded-lg"
            src="https://maps.google.com/maps?q=bangalore&t=&z=13&ie=UTF8&iwloc=&output=embed"
            title="Bangalore Location Map"
          ></iframe>
        </div>
      </div>
    </div>
  );
}