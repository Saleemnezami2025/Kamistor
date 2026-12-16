import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RotateCcw, Clock, Shield, AlertCircle } from "lucide-react";
import { SITE } from "@/config/site";

export default function Returns() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-pink-100 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl font-bold text-gray-900">Returns & Exchanges</h1>
          <p className="mt-4 text-lg text-gray-600">Easy returns and exchanges for your peace of mind</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="space-y-8">
          {/* Return Policy Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <RotateCcw className="w-6 h-6 text-pink-600" />
                Return Policy
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700 mb-4">
                At Kamistor, we want you to be completely satisfied with your purchase. If for any reason you're not happy with your order, we offer easy returns and exchanges within 30 days of purchase.
              </p>
              <div className="grid md:grid-cols-3 gap-6 mt-6">
                <div className="text-center">
                  <div className="w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Clock className="w-8 h-8 text-pink-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">30 Days</h3>
                  <p className="text-sm text-gray-600">Return window from delivery date</p>
                </div>
                <div className="text-center">
                  <div className="w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Shield className="w-8 h-8 text-pink-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Free Returns</h3>
                  <p className="text-sm text-gray-600">No return shipping costs</p>
                </div>
                <div className="text-center">
                  <div className="w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <RotateCcw className="w-8 h-8 text-pink-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Easy Process</h3>
                  <p className="text-sm text-gray-600">Simple online return process</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Return Conditions */}
          <Card>
            <CardHeader>
              <CardTitle>Return Conditions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 bg-pink-600 rounded-full mt-2"></div>
                  <div>
                    <h4 className="font-medium text-gray-900">Unworn Items</h4>
                    <p className="text-sm text-gray-600">Items must be in original condition with all tags attached</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 bg-pink-600 rounded-full mt-2"></div>
                  <div>
                    <h4 className="font-medium text-gray-900">Original Packaging</h4>
                    <p className="text-sm text-gray-600">Items should be returned in original packaging when possible</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 bg-pink-600 rounded-full mt-2"></div>
                  <div>
                    <h4 className="font-medium text-gray-900">30-Day Window</h4>
                    <p className="text-sm text-gray-600">Returns must be initiated within 30 days of delivery</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 bg-pink-600 rounded-full mt-2"></div>
                  <div>
                    <h4 className="font-medium text-gray-900">Proof of Purchase</h4>
                    <p className="text-sm text-gray-600">Original receipt or order confirmation required</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* How to Return */}
          <Card>
            <CardHeader>
              <CardTitle>How to Return</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 bg-pink-600 rounded-full flex items-center justify-center text-white font-bold text-sm">1</div>
                  <div>
                    <h4 className="font-medium text-gray-900">Contact Us</h4>
                    <p className="text-sm text-gray-600">Email us at returns@kamistor.com with your order number and reason for return</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 bg-pink-600 rounded-full flex items-center justify-center text-white font-bold text-sm">2</div>
                  <div>
                    <h4 className="font-medium text-gray-900">Get Return Label</h4>
                    <p className="text-sm text-gray-600">We'll email you a prepaid return shipping label</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 bg-pink-600 rounded-full flex items-center justify-center text-white font-bold text-sm">3</div>
                  <div>
                    <h4 className="font-medium text-gray-900">Pack & Ship</h4>
                    <p className="text-sm text-gray-600">Pack your items securely and attach the return label</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 bg-pink-600 rounded-full flex items-center justify-center text-white font-bold text-sm">4</div>
                  <div>
                    <h4 className="font-medium text-gray-900">Receive Refund</h4>
                    <p className="text-sm text-gray-600">Once we receive your return, we'll process your refund within 5-7 business days</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Exchanges */}
          <Card>
            <CardHeader>
              <CardTitle>Exchanges</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700 mb-4">
                Need a different size or color? We offer free exchanges for the same item in a different size or color.
              </p>
              <div className="bg-pink-50 p-4 rounded-lg">
                <p className="text-sm text-gray-700">
                  <strong>Quick Exchange:</strong> For faster exchanges, you can place a new order for the item you want and return the original item using our standard return process.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Non-Returnable Items */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <AlertCircle className="w-6 h-6 text-orange-500" />
                Non-Returnable Items
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700 mb-4">
                For hygiene and safety reasons, the following items cannot be returned:
              </p>
              <ul className="space-y-2 text-gray-600">
                <li>• Underwear and intimate apparel</li>
                <li>• Swimwear</li>
                <li>• Items worn with visible signs of wear</li>
                <li>• Items without original tags</li>
                <li>• Custom or personalized items</li>
              </ul>
              <p className="mt-4 text-gray-700">
                Made-to-measure garments are made for one person and are final sale. If one doesn't match the
                measurements you gave us, our <a href="/FitPromise" className="font-medium text-pink-700 underline">Fit Promise</a> covers
                a free alteration or remake.
              </p>
            </CardContent>
          </Card>

          {/* Contact Information */}
          <Card>
            <CardHeader>
              <CardTitle>Need Help?</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700 mb-4">
                If you have any questions about returns or exchanges, our customer service team is here to help.
              </p>
              <div className="space-y-2">
                <p className="text-sm"><strong>Email:</strong> <a href={`mailto:${SITE.email}`} className="underline">{SITE.email}</a></p>
                {SITE.phone && <p className="text-sm"><strong>Phone:</strong> {SITE.phone}</p>}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}