import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Settings, Save, RefreshCw, AlertCircle } from 'lucide-react';
import { StoreSettings } from '@/api/entities';
import { AdminAccess } from '@/api/entities';
import AccountSecurity from './AccountSecurity';
import TaxRates from './TaxRates';

export default function AdminSettings() {
  const [storeSettings, setStoreSettings] = useState({
    store_name: 'Kamistor Online Shop',
    store_email: '',
    store_phone: '',
    store_address: '',
    currency: 'usd',
    tax_rate: 8,
    free_shipping_threshold: 100,
    shipping_cost: 10,
    enable_reviews: true,
    enable_wishlist: true,
    maintenance_mode: false,
    order_notifications: true,
    email_notifications: true
  });
  
  const [adminAccess, setAdminAccess] = useState({
    access_code: ''
  });
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    setError('');
    
    try {
      console.log("Loading settings...");
      
      // Load store settings
      const storeData = await StoreSettings.list().catch(err => {
        console.warn("Failed to load store settings:", err);
        return [];
      });
      
      if (storeData.length > 0) {
        setStoreSettings(storeData[0]);
      }

      // Load admin access settings
      const adminData = await AdminAccess.list().catch(err => {
        console.warn("Failed to load admin access:", err);
        return [];
      });
      
      if (adminData.length > 0) {
        setAdminAccess(adminData[0]);
      }

    } catch (err) {
      console.error('Error loading settings:', err);
      setError('Failed to load settings. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const saveStoreSettings = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    
    try {
      // Check if settings exist
      const existingSettings = await StoreSettings.list();
      
      if (existingSettings.length > 0) {
        // Update existing
        await StoreSettings.update(existingSettings[0].id, storeSettings);
      } else {
        // Create new
        await StoreSettings.create(storeSettings);
      }
      
      setSuccess('Store settings saved successfully!');
      
    } catch (err) {
      console.error('Error saving store settings:', err);
      setError('Failed to save store settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const saveAdminAccess = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    
    try {
      if (!adminAccess.access_code.trim()) {
        setError('Admin access code is required.');
        setSaving(false);
        return;
      }

      // Check if admin access exists
      const existingAccess = await AdminAccess.list();
      
      if (existingAccess.length > 0) {
        // Update existing
        await AdminAccess.update(existingAccess[0].id, adminAccess);
      } else {
        // Create new
        await AdminAccess.create(adminAccess);
      }
      
      setSuccess('Admin access code saved successfully!');
      
    } catch (err) {
      console.error('Error saving admin access:', err);
      setError('Failed to save admin access code. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Settings</h1>
          <div className="animate-spin">
            <RefreshCw className="w-5 h-5" />
          </div>
        </div>
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-64 bg-gray-200 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Settings</h1>
        <Button onClick={loadSettings} variant="outline">
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      <AccountSecurity />
      <TaxRates />

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <Alert className="border-green-200 bg-green-50">
          <AlertDescription className="text-green-800">{success}</AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="store" className="space-y-6">
        <TabsList>
          <TabsTrigger value="store">Store Settings</TabsTrigger>
          <TabsTrigger value="admin">Admin Access</TabsTrigger>
        </TabsList>

        <TabsContent value="store">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Store Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="store_name">Store Name</Label>
                  <Input
                    id="store_name"
                    value={storeSettings.store_name}
                    onChange={(e) => setStoreSettings({...storeSettings, store_name: e.target.value})}
                    placeholder="Your Store Name"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="store_email">Store Email</Label>
                  <Input
                    id="store_email"
                    type="email"
                    value={storeSettings.store_email}
                    onChange={(e) => setStoreSettings({...storeSettings, store_email: e.target.value})}
                    placeholder="contact@yourstore.com"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="store_phone">Store Phone</Label>
                  <Input
                    id="store_phone"
                    value={storeSettings.store_phone}
                    onChange={(e) => setStoreSettings({...storeSettings, store_phone: e.target.value})}
                    placeholder="+1 (555) 123-4567"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="currency">Currency</Label>
                  <Input
                    id="currency"
                    value={storeSettings.currency}
                    onChange={(e) => setStoreSettings({...storeSettings, currency: e.target.value})}
                    placeholder="usd"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="tax_rate">Tax Rate (%)</Label>
                  <Input
                    id="tax_rate"
                    type="number"
                    value={storeSettings.tax_rate}
                    onChange={(e) => setStoreSettings({...storeSettings, tax_rate: parseFloat(e.target.value) || 0})}
                    placeholder="8"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="free_shipping_threshold">Free Shipping Threshold ($)</Label>
                  <Input
                    id="free_shipping_threshold"
                    type="number"
                    value={storeSettings.free_shipping_threshold}
                    onChange={(e) => setStoreSettings({...storeSettings, free_shipping_threshold: parseFloat(e.target.value) || 0})}
                    placeholder="100"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="shipping_cost">Standard Shipping Cost ($)</Label>
                  <Input
                    id="shipping_cost"
                    type="number"
                    value={storeSettings.shipping_cost}
                    onChange={(e) => setStoreSettings({...storeSettings, shipping_cost: parseFloat(e.target.value) || 0})}
                    placeholder="10"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="store_address">Store Address</Label>
                <Input
                  id="store_address"
                  value={storeSettings.store_address}
                  onChange={(e) => setStoreSettings({...storeSettings, store_address: e.target.value})}
                  placeholder="123 Main St, City, State, ZIP"
                />
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold">Feature Settings</h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Enable Reviews</Label>
                      <p className="text-sm text-gray-500">Allow customers to leave product reviews</p>
                    </div>
                    <Switch
                      checked={storeSettings.enable_reviews}
                      onCheckedChange={(checked) => setStoreSettings({...storeSettings, enable_reviews: checked})}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Enable Wishlist</Label>
                      <p className="text-sm text-gray-500">Allow customers to save products to wishlist</p>
                    </div>
                    <Switch
                      checked={storeSettings.enable_wishlist}
                      onCheckedChange={(checked) => setStoreSettings({...storeSettings, enable_wishlist: checked})}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Order Notifications</Label>
                      <p className="text-sm text-gray-500">Send notifications for new orders</p>
                    </div>
                    <Switch
                      checked={storeSettings.order_notifications}
                      onCheckedChange={(checked) => setStoreSettings({...storeSettings, order_notifications: checked})}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Email Notifications</Label>
                      <p className="text-sm text-gray-500">Send email confirmations to customers</p>
                    </div>
                    <Switch
                      checked={storeSettings.email_notifications}
                      onCheckedChange={(checked) => setStoreSettings({...storeSettings, email_notifications: checked})}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Maintenance Mode</Label>
                      <p className="text-sm text-gray-500">Put the store in maintenance mode</p>
                    </div>
                    <Switch
                      checked={storeSettings.maintenance_mode}
                      onCheckedChange={(checked) => setStoreSettings({...storeSettings, maintenance_mode: checked})}
                    />
                  </div>
                </div>
              </div>

              <Button onClick={saveStoreSettings} disabled={saving}>
                <Save className="w-4 h-4 mr-2" />
                {saving ? 'Saving...' : 'Save Store Settings'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="admin">
          <Card>
            <CardHeader>
              <CardTitle>Admin Access Control</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="access_code">Admin Access Code</Label>
                <Input
                  id="access_code"
                  type="password"
                  value={adminAccess.access_code}
                  onChange={(e) => setAdminAccess({...adminAccess, access_code: e.target.value})}
                  placeholder="Enter a secure access code"
                />
                <p className="text-sm text-gray-500">
                  This code is required to access the admin panel. Keep it secure and share only with trusted administrators.
                </p>
              </div>

              <Button onClick={saveAdminAccess} disabled={saving}>
                <Save className="w-4 h-4 mr-2" />
                {saving ? 'Saving...' : 'Save Access Code'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}