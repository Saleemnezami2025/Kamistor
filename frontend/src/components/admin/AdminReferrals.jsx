import React, { useState, useEffect } from 'react';
import { Referral } from '@/api/entities';
import { ReferralCode } from '@/api/entities';
import { User } from '@/api/entities';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Gift, DollarSign, Users, TrendingUp, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function AdminReferrals() {
  const [referrals, setReferrals] = useState([]);
  const [referralCodes, setReferralCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredReferrals, setFilteredReferrals] = useState([]);

  useEffect(() => {
    loadReferralData();
  }, []);

  useEffect(() => {
    if (searchTerm) {
      const filtered = referrals.filter(ref =>
        ref.referrer_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ref.buyer_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ref.referrer_name?.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredReferrals(filtered);
    } else {
      setFilteredReferrals(referrals);
    }
  }, [searchTerm, referrals]);

  const loadReferralData = async () => {
    setLoading(true);
    setError('');
    
    try {
      console.log('Loading referral data...');
      
      // Verify admin authentication
      try {
        const currentUser = await User.me();
        console.log('Admin user verified:', currentUser);
      } catch (authError) {
        console.error('Admin auth error:', authError);
        setError('Admin authentication failed. Please ensure you are logged in as admin.');
        setLoading(false);
        return;
      }

      // Load referral data with error handling
      let referralData = [];
      let codeData = [];

      try {
        console.log('Loading referrals...');
        referralData = await Referral.list('-created_date');
        console.log('Referrals loaded:', referralData.length);
      } catch (refError) {
        console.error('Failed to load referrals:', refError);
        try {
          referralData = await Referral.filter({});
          console.log('Referrals loaded via filter:', referralData.length);
        } catch (refFilterError) {
          console.error('Referral.filter() also failed:', refFilterError);
          throw new Error(`Failed to load referrals: ${refFilterError.message}`);
        }
      }

      try {
        console.log('Loading referral codes...');
        codeData = await ReferralCode.list();
        console.log('Referral codes loaded:', codeData.length);
      } catch (codeError) {
        console.error('Failed to load referral codes:', codeError);
        try {
          codeData = await ReferralCode.filter({});
          console.log('Referral codes loaded via filter:', codeData.length);
        } catch (codeFilterError) {
          console.error('ReferralCode.filter() also failed:', codeFilterError);
          // Don't throw error here, just log it - referral codes are less critical
          console.warn('Continuing without referral codes data');
        }
      }

      setReferrals(referralData);
      setReferralCodes(codeData);
      
    } catch (err) {
      console.error('Complete error loading referral data:', err);
      setError(`Failed to load referral data: ${err.message}. Please check your admin permissions.`);
    } finally {
      setLoading(false);
    }
  };

  const totalCreditsEarned = referrals.reduce((sum, ref) => sum + (ref.credits_earned || 0), 0);
  const totalOrderValue = referrals.reduce((sum, ref) => sum + (ref.order_value || 0), 0);
  const uniqueReferrers = new Set(referrals.map(ref => ref.referrer_email)).size;

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Referral Management</h1>
        </div>
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-pink-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading referral data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Referral Management</h1>
        </div>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {error}
          </AlertDescription>
        </Alert>
        <div className="text-center">
          <Button onClick={loadReferralData} variant="outline">
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Referral Management</h1>
        <div className="flex items-center gap-2">
          <Gift className="w-5 h-5 text-gray-500" />
          <span className="text-gray-600">{referrals.length} total referrals</span>
        </div>
      </div>

      {/* Referral Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Referrals</CardTitle>
            <Gift className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{referrals.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Referrers</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{uniqueReferrers}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Credits Earned</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalCreditsEarned.toFixed(2)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Orders Value</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalOrderValue.toFixed(2)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
        <Input
          placeholder="Search referrals by email or name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Referral List */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Referrals</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredReferrals.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {searchTerm ? `No referrals found matching "${searchTerm}"` : 'No referrals found'}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredReferrals.map((referral) => (
                <div key={referral.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                  <div className="flex items-center space-x-4">
                    <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                      <Gift className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">
                        {referral.referrer_name || referral.referrer_email}
                      </p>
                      <p className="text-sm text-gray-500">
                        Referred: {referral.buyer_email}
                      </p>
                      <p className="text-sm text-gray-500">
                        Date: {new Date(referral.created_date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <Badge className="bg-green-100 text-green-800">
                      +${referral.credits_earned?.toFixed(2) || '0.00'}
                    </Badge>
                    <p className="text-sm text-gray-500">
                      Order: ${referral.order_value?.toFixed(2) || '0.00'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}