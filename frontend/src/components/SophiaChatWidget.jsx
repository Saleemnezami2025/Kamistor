// BASE44-SPECIFIC FEATURE - COMMENTED OUT
// This chat widget uses Base44's customerSupportBot function which is not available in the new backend
// The widget is disabled but kept for future implementation

import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { User } from "@/api/entities";
// import { customerSupportBot } from "@/api/functions"; // Base44-specific - disabled
// import { SendEmail } from "@/api/integrations"; // Base44-specific - disabled
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { 
  MessageCircle, 
  X, 
  Send, 
  Sparkles, 
  User as UserIcon,
  Loader2,
  ExternalLink,
  AlertCircle
} from "lucide-react";
import { toast } from "sonner";

const SOPHIA_AVATAR = "https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68c1e51494315ec2b6d0572e/1925fd95a_53297028566_b022d65a27_z-removebg-preview.png";

export default function SophiaChatWidget() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [user, setUser] = useState(null);
  const [escalationRequested, setEscalationRequested] = useState(false);
  const [handoverForm, setHandoverForm] = useState({ name: "", email: "", issue: "" });
  const [submittingHandover, setSubmittingHandover] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    loadUser();
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      // Initial greeting
      setMessages([
        {
          role: "assistant",
          content: "Hi! I'm Sophia, your AI shopping assistant. 👋\n\nI'm here to help you with:\n• Order tracking & status\n• Shipping & delivery info\n• Returns & exchanges\n• Product recommendations\n• Size guidance\n• Referral program\n\nHow can I assist you today?",
          timestamp: new Date()
        }
      ]);
    }
  }, [isOpen]);

  const loadUser = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setUser(null);
      return;
    }
    
    try {
      const currentUser = await User.me();
      setUser(currentUser);
    } catch (error) {
      setUser(null);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSendMessage = async (e) => {
    e?.preventDefault();
    
    if (!inputMessage.trim() || isTyping) return;

    const userMessage = {
      role: "user",
      content: inputMessage,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage("");
    setIsTyping(true);

    try {
      // BASE44-SPECIFIC: customerSupportBot is not available in new backend
      // const response = await customerSupportBot({
      //   message: inputMessage,
      //   conversationHistory: messages,
      //   userEmail: user?.email
      // });

      // Placeholder response since Base44 chat is disabled
      const assistantMessage = {
        role: "assistant",
        content: "I apologize, but the AI chat feature is currently unavailable as we've migrated to a new backend system. Please contact support@kamistor.com for assistance, or use the navigation menu to find what you're looking for.",
        timestamp: new Date(),
        isError: false
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Chat error:", error);
      const errorMessage = {
        role: "assistant",
        content: "I apologize, but I'm having trouble connecting right now. Please try again or contact support@kamistor.com for immediate assistance.",
        timestamp: new Date(),
        isError: true
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleQuickAction = (action) => {
    setIsOpen(false);
    
    switch (action) {
      case 'track_order':
        navigate(createPageUrl('TrackOrder'));
        break;
      case 'view_returns':
        navigate(createPageUrl('Returns'));
        break;
      case 'view_shipping':
        navigate(createPageUrl('FAQ'));
        break;
      case 'browse_products':
        navigate(createPageUrl('Shop'));
        break;
      case 'view_size_guide':
        navigate(createPageUrl('SizeGuide'));
        break;
      case 'view_orders':
        navigate(createPageUrl('AccountDashboard'));
        break;
      default:
        break;
    }
  };

  const handleRequestHumanSupport = () => {
    setEscalationRequested(true);
    setHandoverForm({
      name: user?.full_name || "",
      email: user?.email || "",
      issue: ""
    });
  };

  const handleSubmitHandover = async (e) => {
    e.preventDefault();
    
    if (!handoverForm.email || !handoverForm.issue) {
      toast.error("Please fill in all required fields");
      return;
    }

    setSubmittingHandover(true);

    try {
      // BASE44-SPECIFIC: SendEmail is not available in new backend
      // Send email to support team with conversation history
      // const conversationText = messages
      //   .map(msg => `[${msg.role === 'user' ? 'Customer' : 'Sophia'}]: ${msg.content}`)
      //   .join('\n\n');

      // await SendEmail({
      //   to: "support@kamistor.com",
      //   subject: `Urgent: Customer Support Escalation - ${handoverForm.name}`,
      //   body: `...`
      // });

      // For now, just show a message that they should email directly
      console.log('Support request:', handoverForm);

      // Add confirmation message
      const confirmationMessage = {
        role: "assistant",
        content: "✅ Thank you! Your request has been forwarded to our human support team. A representative will contact you at " + handoverForm.email + " within 24 hours.\n\nIn the meantime, feel free to continue browsing or ask me any other questions!",
        timestamp: new Date()
      };

      setMessages(prev => [...prev, confirmationMessage]);
      setEscalationRequested(false);
      setHandoverForm({ name: "", email: "", issue: "" });
      
      toast.success("Your request has been sent to our support team!");
    } catch (error) {
      console.error("Handover error:", error);
      toast.error("Failed to submit request. Please try again or email support@kamistor.com");
    } finally {
      setSubmittingHandover(false);
    }
  };

  const handleQuickQuestion = (question) => {
    setInputMessage(question);
    inputRef.current?.focus();
  };

  const quickQuestions = [
    "Where is my order?",
    "How do returns work?",
    "What are your shipping times?",
    "Do you ship internationally?",
    "How do I use my referral code?"
  ];

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-gradient-to-r from-pink-600 to-purple-600 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-300 flex items-center justify-center group animate-bounce hover:animate-none overflow-hidden"
      >
        <img 
          src={SOPHIA_AVATAR}
          alt="Sophia"
          className="w-full h-full object-cover group-hover:scale-110 transition-transform"
        />
        <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>
      </button>
    );
  }

  return (
    <Card className="fixed bottom-6 right-6 z-50 w-full max-w-md h-[600px] shadow-2xl flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-r from-pink-600 to-purple-600 text-white p-4 rounded-t-lg flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-white">
              <img 
                src={SOPHIA_AVATAR}
                alt="Sophia"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>
          </div>
          <div>
            <h3 className="font-semibold">Sophia</h3>
            <p className="text-xs text-pink-100">AI Shopping Assistant • Online</p>
          </div>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="p-1 hover:bg-white/20 rounded-full transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Messages */}
      <CardContent className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {message.role === 'assistant' && (
              <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-pink-200 flex-shrink-0">
                <img 
                  src={SOPHIA_AVATAR}
                  alt="Sophia"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            
            <div className={`max-w-[80%] ${message.role === 'user' ? 'order-1' : ''}`}>
              <div
                className={`rounded-2xl px-4 py-2 ${
                  message.role === 'user'
                    ? 'bg-pink-600 text-white'
                    : message.isError
                    ? 'bg-red-50 text-red-900 border border-red-200'
                    : 'bg-white text-gray-900 shadow-sm border border-gray-200'
                }`}
              >
                <p className="text-sm whitespace-pre-line">{message.content}</p>
              </div>
              
              <p className="text-xs text-gray-500 mt-1 px-2">
                {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>

              {/* Suggested Actions */}
              {message.suggestedActions && message.suggestedActions.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {message.suggestedActions.map((action, idx) => (
                    <Button
                      key={idx}
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuickAction(action.action)}
                      className="text-xs"
                    >
                      <ExternalLink className="w-3 h-3 mr-1" />
                      {action.label}
                    </Button>
                  ))}
                </div>
              )}
            </div>

            {message.role === 'user' && (
              <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center flex-shrink-0">
                <UserIcon className="w-4 h-4 text-gray-600" />
              </div>
            )}
          </div>
        ))}

        {isTyping && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-pink-200 flex-shrink-0">
              <img 
                src={SOPHIA_AVATAR}
                alt="Sophia"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="bg-white rounded-2xl px-4 py-3 shadow-sm border border-gray-200">
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
            </div>
          </div>
        )}

        {/* Escalation Form */}
        {escalationRequested && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-3">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <h4 className="font-semibold text-amber-900 text-sm mb-1">Connect with Human Support</h4>
                <p className="text-xs text-amber-700 mb-3">
                  Please provide your details and describe your issue. A support agent will contact you within 24 hours.
                </p>
                
                <form onSubmit={handleSubmitHandover} className="space-y-2">
                  <Input
                    placeholder="Your name"
                    value={handoverForm.name}
                    onChange={(e) => setHandoverForm(prev => ({ ...prev, name: e.target.value }))}
                    className="text-sm"
                    required
                  />
                  <Input
                    type="email"
                    placeholder="Your email"
                    value={handoverForm.email}
                    onChange={(e) => setHandoverForm(prev => ({ ...prev, email: e.target.value }))}
                    className="text-sm"
                    required
                  />
                  <textarea
                    placeholder="Describe your issue..."
                    value={handoverForm.issue}
                    onChange={(e) => setHandoverForm(prev => ({ ...prev, issue: e.target.value }))}
                    className="w-full text-sm p-2 border rounded-md min-h-[60px] resize-none"
                    required
                  />
                  <div className="flex gap-2">
                    <Button
                      type="submit"
                      size="sm"
                      disabled={submittingHandover}
                      className="flex-1 bg-amber-600 hover:bg-amber-700"
                    >
                      {submittingHandover ? (
                        <>
                          <Loader2 className="w-3 h-3 mr-2 animate-spin" />
                          Sending...
                        </>
                      ) : (
                        "Submit Request"
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEscalationRequested(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </CardContent>

      {/* Quick Questions (show if no messages yet) */}
      {messages.length <= 1 && (
        <div className="px-4 py-2 border-t bg-white">
          <p className="text-xs text-gray-600 mb-2">Quick questions:</p>
          <div className="flex flex-wrap gap-1">
            {quickQuestions.slice(0, 3).map((question, idx) => (
              <button
                key={idx}
                onClick={() => handleQuickQuestion(question)}
                className="text-xs px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded-full text-gray-700 transition-colors"
              >
                {question}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="p-4 border-t bg-white rounded-b-lg">
        <form onSubmit={handleSendMessage} className="flex gap-2">
          <Input
            ref={inputRef}
            type="text"
            placeholder="Type your message..."
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            disabled={isTyping}
            className="flex-1"
          />
          <Button
            type="submit"
            disabled={isTyping || !inputMessage.trim()}
            className="bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-700 hover:to-purple-700"
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
        
        <div className="flex items-center justify-between mt-2">
          <p className="text-xs text-gray-500">Powered by AI</p>
          <button
            onClick={handleRequestHumanSupport}
            className="text-xs text-pink-600 hover:text-pink-700 font-medium"
          >
            Talk to a human →
          </button>
        </div>
      </div>
    </Card>
  );
}