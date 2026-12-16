
import React, { useState, useEffect } from "react";
import { BankAccount, PaymentSettings } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { 
  PlusCircle, 
  Edit, 
  Trash2, 
  CreditCard, 
  Banknote, 
  AlertTriangle,
  CheckCircle,
  ExternalLink,
  Save
} from "lucide-react";

export default function AdminPayments() {
  const [bankAccounts, setBankAccounts] = useState([]);
  const [paymentSettings, setPaymentSettings] = useState(null);
  const [showBankForm, setShowBankForm] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    account_name: "",
    bank_name: "",
    account_number: "",
    routing_number: "",
    account_type: "checking"
  });
  const [message, setMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [accounts, settings] = await Promise.all([
        BankAccount.list(),
        PaymentSettings.list()
      ]);
      setBankAccounts(accounts);
      if (settings.length > 0) {
        setPaymentSettings(settings[0]);
      } else {
        setPaymentSettings({
          stripe_publishable_key: '',
          stripe_secret_key: '',
          currency: 'usd', // Default values for new settings
          automatic_payouts: false,
          payout_schedule: 'daily',
        });
      }
    } catch (error) {
      console.error("Error loading payment data:", error);
      setMessage({ text: "Failed to load payment data.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSettingsChange = (field, value) => {
    setPaymentSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleBankSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingAccount) {
        await BankAccount.update(editingAccount.id, formData);
      } else {
        await BankAccount.create(formData);
      }
      setShowBankForm(false);
      setEditingAccount(null);
      setFormData({ account_name: "", bank_name: "", account_number: "", routing_number: "", account_type: "checking" });
      loadData();
      setMessage({ text: 'Bank account saved successfully!', type: 'success' });
    } catch (error) {
      console.error("Error saving bank account:", error);
      setMessage({ text: 'Failed to save bank account.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStripeSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (paymentSettings.id) {
        await PaymentSettings.update(paymentSettings.id, paymentSettings);
      } else {
        await PaymentSettings.create(paymentSettings);
      }
      loadData(); // Reload data to get updated settings and potentially a new ID
      setMessage({ text: 'Stripe settings saved successfully!', type: 'success' });
    } catch (error) {
      console.error("Error saving stripe settings:", error);
      setMessage({ text: 'Failed to save stripe settings.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (account) => {
    setEditingAccount(account);
    setFormData(account);
    setShowBankForm(true);
  };

  const handleDelete = async (accountId) => {
    if (window.confirm("Are you sure you want to delete this bank account?")) {
      try {
        await BankAccount.delete(accountId);
        loadData();
        setMessage({ text: 'Bank account deleted successfully!', type: 'success' });
      } catch (error) {
        console.error("Error deleting bank account:", error);
        setMessage({ text: 'Failed to delete bank account.', type: 'error' });
      }
    }
  };

  const handleSetPrimary = async (accountId) => {
    try {
      await Promise.all(bankAccounts.map(acc => 
        BankAccount.update(acc.id, { is_primary: false })
      ));
      await BankAccount.update(accountId, { is_primary: true });
      loadData();
      setMessage({ text: 'Primary bank account updated successfully!', type: 'success' });
    } catch (error) {
      console.error("Error setting primary account:", error);
      setMessage({ text: 'Failed to set primary bank account.', type: 'error' });
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "verified":
        return "bg-green-100 text-green-800";
      case "pending":
        return "bg-yellow-100 text-yellow-800";
      case "rejected":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading payment settings...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Payments & Banking</h1>
          <p className="text-gray-600 mt-1">Manage your payment processing, Stripe connection, and bank accounts</p>
        </div>
      </div>
      
      {message.text && (
        <Alert variant={message.type === 'success' ? 'default' : 'destructive'} className={message.type === 'success' ? 'bg-green-50 border-green-200' : ''}>
          {message.type === 'success' ? <CheckCircle className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          <AlertTitle>{message.type === 'success' ? 'Success' : 'Error'}</AlertTitle>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="stripe" className="space-y-6">
        <TabsList>
          <TabsTrigger value="stripe">Stripe Connection</TabsTrigger>
          <TabsTrigger value="banks">Bank Accounts</TabsTrigger>
          <TabsTrigger value="payouts">Payout Info</TabsTrigger>
        </TabsList>

        {/* Stripe Settings Tab */}
        <TabsContent value="stripe" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                Stripe API Configuration
              </CardTitle>
              <CardDescription>
                Enter your API keys from your Stripe Dashboard to enable live payments.
                <Button variant="link" className="p-0 ml-2 text-blue-600" asChild>
                  <a href="https://docs.stripe.com" target="_blank" rel="noopener noreferrer">
                    Learn about Stripe Setup <ExternalLink className="w-3 h-3 ml-1" />
                  </a>
                </Button>
              </CardDescription>
            </CardHeader>
            <CardContent>
              {paymentSettings && paymentSettings.stripe_publishable_key && paymentSettings.stripe_secret_key ? (
                  <Alert className="mb-6 bg-green-50 border-green-200">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <AlertTitle className="text-green-800 font-semibold">Stripe is Connected</AlertTitle>
                    <AlertDescription className="text-green-700">
                      Your store is configured to accept live payments.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <Alert variant="destructive" className="mb-6">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle className="font-semibold">Stripe Not Connected</AlertTitle>
                    <AlertDescription>
                      Enter your API keys below to start accepting payments.
                      Checkout is currently in simulation mode. No real payments will be processed until Stripe is configured.
                    </AlertDescription>
                  </Alert>
              )}
              
              <form onSubmit={handleSaveStripeSettings} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="stripe_publishable_key">Stripe Publishable Key *</Label>
                  <Input 
                    id="stripe_publishable_key"
                    placeholder="pk_live_..."
                    value={paymentSettings?.stripe_publishable_key || ''}
                    onChange={(e) => handleSettingsChange('stripe_publishable_key', e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="stripe_secret_key">Stripe Secret Key *</Label>
                  <Input 
                    id="stripe_secret_key"
                    type="password"
                    placeholder="sk_live_..."
                    value={paymentSettings?.stripe_secret_key || ''}
                    onChange={(e) => handleSettingsChange('stripe_secret_key', e.target.value)}
                    required
                  />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" disabled={saving} className="bg-pink-600 hover:bg-pink-700">
                    <Save className="w-4 h-4 mr-2" />
                    {saving ? 'Saving...' : 'Save Stripe Keys'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Bank Accounts Tab */}
        <TabsContent value="banks" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle className="flex items-center gap-2">
                  <Banknote className="w-5 h-5" />
                  Bank Accounts ({bankAccounts.length})
                </CardTitle>
                <Button onClick={() => { setShowBankForm(true); setEditingAccount(null); setFormData({ account_name: "", bank_name: "", account_number: "", routing_number: "", account_type: "checking" }); }} className="bg-pink-600 hover:bg-pink-700">
                  <PlusCircle className="w-4 h-4 mr-2" />
                  Add Bank Account
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {showBankForm && (
                <Card className="mb-6">
                  <CardHeader>
                    <CardTitle>{editingAccount ? "Edit Bank Account" : "Add Bank Account"}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleBankSubmit} className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="account_name">Account Holder Name *</Label>
                          <Input
                            id="account_name"
                            value={formData.account_name}
                            onChange={(e) => handleInputChange("account_name", e.target.value)}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="bank_name">Bank Name *</Label>
                          <Input
                            id="bank_name"
                            value={formData.bank_name}
                            onChange={(e) => handleInputChange("bank_name", e.target.value)}
                            required
                          />
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="account_number">Account Number *</Label>
                          <Input
                            id="account_number"
                            type="password"
                            value={formData.account_number}
                            onChange={(e) => handleInputChange("account_number", e.target.value)}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="routing_number">Routing Number *</Label>
                          <Input
                            id="routing_number"
                            value={formData.routing_number}
                            onChange={(e) => handleInputChange("routing_number", e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="account_type">Account Type</Label>
                        <Select value={formData.account_type} onValueChange={(value) => handleInputChange("account_type", value)}>
                          <SelectTrigger className="w-full md:w-48">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="checking">Checking</SelectItem>
                            <SelectItem value="savings">Savings</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="flex gap-4">
                        <Button type="submit" disabled={saving} className="bg-pink-600 hover:bg-pink-700">
                          {saving ? 'Saving...' : (editingAccount ? "Update Account" : "Add Account")}
                        </Button>
                        <Button type="button" variant="outline" onClick={() => {
                          setShowBankForm(false);
                          setEditingAccount(null);
                          setFormData({ account_name: "", bank_name: "", account_number: "", routing_number: "", account_type: "checking" });
                        }}>
                          Cancel
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}

              {bankAccounts.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Account Name</TableHead>
                      <TableHead>Bank</TableHead>
                      <TableHead>Account Number</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Primary</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bankAccounts.map((account) => (
                      <TableRow key={account.id}>
                        <TableCell className="font-medium">{account.account_name}</TableCell>
                        <TableCell>{account.bank_name}</TableCell>
                        <TableCell className="font-mono">****{account.account_number.slice(-4)}</TableCell>
                        <TableCell className="capitalize">{account.account_type}</TableCell>
                        <TableCell>
                          <Badge className={getStatusColor(account.status)}>
                            {account.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {account.is_primary ? (
                            <Badge className="bg-blue-100 text-blue-800">Primary</Badge>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleSetPrimary(account.id)}
                            >
                              Set Primary
                            </Button>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button variant="ghost" size="icon" onClick={() => handleEdit(account)}>
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleDelete(account.id)}>
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8">
                  <Banknote className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Bank Accounts</h3>
                  <p className="text-gray-600">Add a bank account to receive payments</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payout Settings Tab */}
        <TabsContent value="payouts" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Payout Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <strong>How Stripe Payouts Work:</strong>
                  <ul className="mt-2 space-y-1 text-sm">
                    <li>• Stripe holds funds for 2-7 business days for risk management</li>
                    <li>• Automatic payouts transfer available balance to your bank account</li>
                    <li>• Payout schedule can be daily, weekly, or monthly</li>
                    <li>• Stripe fees: 2.9% + 30¢ per successful card charge</li>
                    <li>• International cards: additional 1% fee</li>
                  </ul>
                </AlertDescription>
              </Alert>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Current Settings</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {paymentSettings ? (
                      <div className="space-y-2">
                        <p><strong>Currency:</strong> {paymentSettings.currency?.toUpperCase()}</p>
                        <p><strong>Auto Payouts:</strong> {paymentSettings.automatic_payouts ? 'Enabled' : 'Disabled'}</p>
                        <p><strong>Schedule:</strong> {paymentSettings.payout_schedule}</p>
                      </div>
                    ) : (
                      <p className="text-gray-500">No payment settings configured</p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Next Steps</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <CheckCircle className={`w-4 h-4 ${paymentSettings && paymentSettings.stripe_publishable_key && paymentSettings.stripe_secret_key ? 'text-green-500' : 'text-gray-400'}`} />
                        <span className={paymentSettings && paymentSettings.stripe_publishable_key && paymentSettings.stripe_secret_key ? 'text-green-600' : 'text-gray-500'}>
                          Configure Stripe API Keys
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle className={`w-4 h-4 ${bankAccounts.length > 0 ? 'text-green-500' : 'text-gray-400'}`} />
                        <span className={bankAccounts.length > 0 ? 'text-green-600' : 'text-gray-500'}>
                          Add Bank Account
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-orange-500" />
                        <span className="text-orange-600">Enable Backend Functions (e.g., Webhooks)</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
