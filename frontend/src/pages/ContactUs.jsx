import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Mail, Phone, MapPin, Clock, Send } from "lucide-react";
import { ContactMessage } from "@/api/entities";
import { ConsultationButton } from "../components/Consultation";
import Seo from "../components/Seo";
import { SITE } from "@/config/site";
import { ALL_FAQS } from "@/content/faqs";

export default function ContactUs() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: ""
  });
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");
    
    try {
      await ContactMessage.create(formData);
      setSuccess(true);
      setFormData({ name: "", email: "", subject: "", message: "" });
    } catch (error) {
      setError(error.response?.data?.error || `We couldn't send your message. Please email us at ${SITE.email}.`);
    } finally {
      setSending(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="min-h-screen bg-cream">
      <Seo
        title="Contact Kamistor — Sacramento Clothing Store"
        description={`Contact Kamistor in Sacramento, California about orders, sizing, returns or made-to-measure clothing. Email ${SITE.email}.`}
        path="/ContactUs"
      />
      <header className="container-x border-b border-ink/10 pb-10 pt-14 md:pt-20">
        <p className="eyebrow">Contact</p>
        <h1 className="mt-3 font-display text-5xl md:text-6xl">We'd love to hear from you</h1>
        <p className="mt-3 text-ink-soft">Questions about an order, sizing or a custom garment? Send us a message and we'll get back to you.</p>
        <div className="mt-5"><ConsultationButton /></div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid md:grid-cols-2 gap-12">
          {/* Contact Form */}
          <div>
            <Card>
              <CardHeader>
                <CardTitle>Send us a message</CardTitle>
              </CardHeader>
              <CardContent>
                {success ? (
                  <div className="text-center py-8">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Send className="w-8 h-8 text-green-600" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Message Sent!</h3>
                    <p className="text-gray-600">Thank you for contacting us. We'll get back to you soon!</p>
                    <Button 
                      onClick={() => setSuccess(false)} 
                      className="mt-4 bg-pink-600 hover:bg-pink-700"
                    >
                      Send Another Message
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="contact-name" className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                        <Input
                          id="contact-name"
                          autoComplete="name"
                          value={formData.name}
                          onChange={(e) => handleInputChange('name', e.target.value)}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="contact-email" className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                        <Input
                          id="contact-email"
                          autoComplete="email"
                          type="email"
                          value={formData.email}
                          onChange={(e) => handleInputChange('email', e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    
                    <div>
                      <label htmlFor="contact-subject" className="block text-sm font-medium text-gray-700 mb-2">Subject</label>
                      <Input
                        id="contact-subject"
                        value={formData.subject}
                        onChange={(e) => handleInputChange('subject', e.target.value)}
                        required
                      />
                    </div>
                    
                    <div>
                      <label htmlFor="contact-message" className="block text-sm font-medium text-gray-700 mb-2">Message</label>
                      <Textarea
                        id="contact-message"
                        value={formData.message}
                        onChange={(e) => handleInputChange('message', e.target.value)}
                        rows={6}
                        required
                      />
                    </div>
                    
                    {error && (
                      <div className="text-red-600 text-sm">{error}</div>
                    )}
                    
                    <Button 
                      type="submit" 
                      disabled={sending}
                      className="w-full bg-pink-600 hover:bg-pink-700"
                    >
                      {sending ? "Sending..." : "Send Message"}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Contact Information */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Get in Touch</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center gap-4">
                  <Mail className="w-5 h-5 text-ink-soft" aria-hidden="true" />
                  <div>
                    <h3 className="font-semibold text-gray-900">Email</h3>
                    <a href={`mailto:${SITE.email}`} className="text-gray-600 hover:text-ink">{SITE.email}</a>
                  </div>
                </div>

                {SITE.phone && (
                  <div className="flex items-center gap-4">
                    <Phone className="w-5 h-5 text-ink-soft" aria-hidden="true" />
                    <div>
                      <h3 className="font-semibold text-gray-900">Phone</h3>
                      <a href={`tel:${SITE.phone.replace(/[^+\d]/g, '')}`} className="text-gray-600 hover:text-ink">{SITE.phone}</a>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-4">
                  <MapPin className="w-5 h-5 text-ink-soft" aria-hidden="true" />
                  <div>
                    <h3 className="font-semibold text-gray-900">Location</h3>
                    <address className="not-italic text-gray-600">
                      {SITE.address.streetAddress && <>{SITE.address.streetAddress}<br /></>}
                      {SITE.address.locality}, {SITE.address.region} {SITE.address.postalCode}
                    </address>
                  </div>
                </div>

                {SITE.hours.length > 0 && (
                  <div className="flex items-center gap-4">
                    <Clock className="w-5 h-5 text-ink-soft" aria-hidden="true" />
                    <div>
                      <h3 className="font-semibold text-gray-900">Hours</h3>
                      {SITE.hours.map(h => (
                        <p key={h.days.join()} className="text-gray-600">{h.days.join(', ')}: {h.opens}–{h.closes}</p>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Frequently Asked Questions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {["shipping-time", "returns", "international"].map(id => ALL_FAQS.find(f => f.id === id)).map(faq => (
                    <div key={faq.id}>
                      <h4 className="font-medium text-gray-900">{faq.question}</h4>
                      <p className="text-sm text-gray-600 mt-1">{faq.answer}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}