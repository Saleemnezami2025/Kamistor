
import React, { useState, useEffect } from 'react';
import { User } from '@/api/entities';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Users, Mail, Calendar, AlertCircle, ShieldOff, ShieldCheck, DollarSign, AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";

export default function AdminCustomers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredCustomers, setFilteredCustomers] = useState([]);

  useEffect(() => {
    loadCustomers();
  }, []);

  useEffect(() => {
    if (searchTerm) {
      const filtered = customers.filter(customer =>
        customer.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        customer.email?.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredCustomers(filtered);
    } else {
      setFilteredCustomers(customers);
    }
  }, [searchTerm, customers]);

  const loadCustomers = async () => {
    setLoading(true);
    setError('');
    
    try {
      // First, verify admin is authenticated
      const currentUser = await User.me();
      if (!currentUser || currentUser.role !== 'admin') {
        throw new Error("Access denied. You must be an admin to view this page.");
      }

      const allUsers = await User.list();

      // Filter out admin users and sort by creation date
      const regularCustomers = allUsers
        .filter(user => user.role !== 'admin')
        .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
      
      setCustomers(regularCustomers);
      
    } catch (err) {
      console.error('Error loading customers:', err);
      setError(`Failed to load customer data: ${err.message}. Please check your admin permissions.`);
    } finally {
      setLoading(false);
    }
  };

  const handleBlockToggle = async (customer) => {
    const newStatus = !customer.is_blocked;
    const action = newStatus ? 'block' : 'unblock';
    
    if (!window.confirm(`Are you sure you want to ${action} ${customer.full_name || customer.email}? This will affect their ability to use referral codes and potentially other functionalities.`)) {
        return;
    }

    try {
        await User.update(customer.id, { is_blocked: newStatus });
        
        setCustomers(prevCustomers => 
            prevCustomers.map(c => 
                c.id === customer.id ? { ...c, is_blocked: newStatus } : c
            )
        );
        
        toast.success(`Customer ${customer.full_name || customer.email} has been ${action}ed.`);
        
    } catch (err) {
        console.error(`Failed to ${action} customer:`, err);
        toast.error(`Could not ${action} the customer. Please try again.`);
    }
  };

  const handleResetCredit = async (customer) => {
    const confirmation = window.confirm(
      `Are you sure you want to reset ${customer.full_name || customer.email}'s store credit to $0? This action marks the credit as paid and cannot be undone.`
    );

    if (!confirmation) {
      return;
    }

    try {
      await User.update(customer.id, { store_credit: 0 });

      setCustomers(prevCustomers =>
        prevCustomers.map(c =>
          c.id === customer.id ? { ...c, store_credit: 0 } : c
        )
      );

      toast.success(`${customer.full_name || customer.email}'s store credit has been reset to $0.`);

    } catch (err) {
      console.error(`Failed to reset credit for customer:`, err);
      toast.error(`Could not reset the customer's credit. Please try again.`);
    }
  };


  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Customer Management</h1>
        </div>
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-pink-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading customer data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Data Loading Error</AlertTitle>
        <AlertDescription>
          {error}
        </AlertDescription>
        <Button onClick={loadCustomers} variant="secondary" className="mt-4">
          Try again
        </Button>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <Toaster position="top-center" richColors />
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Customer Management</h1>
        <div className="text-lg font-semibold">{filteredCustomers.length} Customers</div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
        <Input
          placeholder="Search customers by name or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCustomers.length === 0 ? (
          <p className="col-span-full text-center text-gray-500 py-8">
            {searchTerm ? `No customers found matching "${searchTerm}".` : "No customers available."}
          </p>
        ) : (
          filteredCustomers.map(customer => (
            <Card key={customer.id} className="shadow-sm hover:shadow-md transition-shadow">
              <CardHeader>
                <CardTitle className="flex justify-between items-start">
                  <span className="truncate text-lg">{customer.full_name || 'No Name Provided'}</span>
                  <Badge variant={customer.is_blocked ? 'destructive' : 'secondary'} className="whitespace-nowrap ml-2">
                    {customer.is_blocked ? 
                      <><ShieldOff className="w-3 h-3 mr-1"/>Blocked</> : 
                      <><ShieldCheck className="w-3 h-3 mr-1"/>Active</>}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-gray-700">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-gray-400" />
                  <a href={`mailto:${customer.email}`} className="text-blue-600 hover:underline truncate">{customer.email}</a>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <span>Joined: {new Date(customer.created_date).toLocaleDateString()}</span>
                </div>
                {customer.referral_code && (
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      Code: {customer.referral_code}
                    </Badge>
                  </div>
                )}
                {(customer.store_credit || 0) > 0 && (
                  <div className="flex items-center gap-2 p-2 bg-green-50 rounded-md border border-green-200">
                    <DollarSign className="w-4 h-4 text-green-600" />
                    <span className="font-semibold text-green-700">
                      ${(customer.store_credit || 0).toFixed(2)} Credit
                    </span>
                  </div>
                )}
              </CardContent>
              <div className="p-4 border-t space-y-2">
                <Button 
                  variant={customer.is_blocked ? "outline" : "destructive"} 
                  size="sm" 
                  onClick={() => handleBlockToggle(customer)}
                  className="w-full"
                >
                  {customer.is_blocked ? 
                    <><ShieldCheck className="w-4 h-4 mr-2" />Unblock Customer</> : 
                    <><ShieldOff className="w-4 h-4 mr-2" />Block Customer</>}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleResetCredit(customer)}
                  disabled={!customer.store_credit || customer.store_credit === 0}
                  className="w-full"
                >
                  <DollarSign className="w-4 h-4 mr-2" />
                  Reset Credit to $0 (Mark as Paid)
                </Button>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
