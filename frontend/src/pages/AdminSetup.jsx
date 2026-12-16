import React, { useState, useEffect } from "react";
import { AdminCredentials } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CheckCircle, AlertTriangle, UserPlus, Eye, EyeOff } from "lucide-react";

export default function AdminSetupPage() {
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    confirmPassword: "",
    email: "",
    full_name: ""
  });
  const [existingAdmins, setExistingAdmins] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", content: "" });
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    loadExistingAdmins();
  }, []);

  const loadExistingAdmins = async () => {
    try {
      const admins = await AdminCredentials.list();
      setExistingAdmins(admins);
    } catch (error) {
      console.error("Error loading existing admins:", error);
    }
  };

  const hashPassword = (password) => {
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
      const char = password.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString();
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const validateForm = () => {
    if (!formData.username || !formData.password || !formData.email || !formData.full_name) {
      setMessage({ type: "error", content: "All fields are required." });
      return false;
    }

    if (formData.password !== formData.confirmPassword) {
      setMessage({ type: "error", content: "Passwords do not match." });
      return false;
    }

    if (formData.password.length < 6) {
      setMessage({ type: "error", content: "Password must be at least 6 characters long." });
      return false;
    }

    const existingUsernames = existingAdmins.map(admin => admin.username);
    if (existingUsernames.includes(formData.username)) {
      setMessage({ type: "error", content: "Username already exists." });
      return false;
    }

    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: "", content: "" });

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    try {
      const hashedPassword = hashPassword(formData.password);
      
      await AdminCredentials.create({
        username: formData.username,
        password: hashedPassword,
        email: formData.email,
        full_name: formData.full_name,
        is_active: true
      });

      setMessage({ type: "success", content: "Admin account created successfully!" });
      setFormData({
        username: "",
        password: "",
        confirmPassword: "",
        email: "",
        full_name: ""
      });
      loadExistingAdmins();
    } catch (error) {
      console.error("Error creating admin:", error);
      setMessage({ type: "error", content: "Failed to create admin account." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 to-purple-100 p-6">
      <div className="max-w-2xl mx-auto space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">Admin Setup</h1>
          <p className="text-gray-600 mt-2">Create and manage admin accounts</p>
        </div>

        {/* Existing Admins */}
        {existingAdmins.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Existing Admin Accounts ({existingAdmins.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {existingAdmins.map((admin) => (
                  <div key={admin.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium">{admin.full_name}</p>
                      <p className="text-sm text-gray-600">@{admin.username} • {admin.email}</p>
                    </div>
                    <div className={`px-3 py-1 rounded-full text-sm ${
                      admin.is_active 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {admin.is_active ? 'Active' : 'Inactive'}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Create New Admin */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="w-5 h-5" />
              Create New Admin Account
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="full_name">Full Name</Label>
                  <Input
                    id="full_name"
                    value={formData.full_name}
                    onChange={(e) => handleInputChange("full_name", e.target.value)}
                    placeholder="John Doe"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <Input
                    id="username"
                    value={formData.username}
                    onChange={(e) => handleInputChange("username", e.target.value)}
                    placeholder="admin"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  placeholder="admin@kamistor.com"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={formData.password}
                      onChange={(e) => handleInputChange("password", e.target.value)}
                      placeholder="Minimum 6 characters"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={formData.confirmPassword}
                    onChange={(e) => handleInputChange("confirmPassword", e.target.value)}
                    placeholder="Re-enter password"
                    required
                  />
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full bg-pink-600 hover:bg-pink-700" 
                disabled={loading}
              >
                {loading ? "Creating Account..." : "Create Admin Account"}
              </Button>
            </form>

            {message.content && (
              <Alert 
                variant={message.type === 'success' ? 'default' : 'destructive'} 
                className={`mt-4 ${message.type === 'success' ? 'bg-green-50 border-green-200' : ''}`}
              >
                {message.type === 'success' ? 
                  <CheckCircle className="h-4 w-4" /> : 
                  <AlertTriangle className="h-4 w-4" />
                }
                <AlertTitle>{message.type === 'success' ? 'Success' : 'Error'}</AlertTitle>
                <AlertDescription>{message.content}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        <div className="text-center text-sm text-gray-600">
          <p>After creating an admin account, you can login at the Admin Login page.</p>
        </div>
      </div>
    </div>
  );
}