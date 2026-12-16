import React, { useState, useEffect } from "react";
import { Review } from "@/api/entities";
import { Product } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Star, Check, X, Eye, Search, Loader2, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export default function AdminReviews() {
  const [reviews, setReviews] = useState([]);
  const [products, setProducts] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedReview, setSelectedReview] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [allReviews, allProducts] = await Promise.all([
        Review.list('-created_date'),
        Product.list()
      ]);
      
      setReviews(allReviews);
      
      const productMap = {};
      allProducts.forEach(p => { productMap[p.id] = p; });
      setProducts(productMap);
    } catch (error) {
      console.error("Error loading reviews:", error);
      toast.error("Failed to load reviews");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (reviewId) => {
    setProcessing(true);
    try {
      await Review.update(reviewId, { 
        status: "approved",
        admin_notes: adminNotes || undefined
      });
      setReviews(reviews.map(r => 
        r.id === reviewId ? { ...r, status: "approved", admin_notes: adminNotes } : r
      ));
      toast.success("Review approved");
      setShowModal(false);
      setAdminNotes("");
    } catch (error) {
      toast.error("Failed to approve review");
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async (reviewId) => {
    if (!adminNotes.trim()) {
      toast.error("Please provide a reason for rejection");
      return;
    }
    
    setProcessing(true);
    try {
      await Review.update(reviewId, { 
        status: "rejected",
        admin_notes: adminNotes
      });
      setReviews(reviews.map(r => 
        r.id === reviewId ? { ...r, status: "rejected", admin_notes: adminNotes } : r
      ));
      toast.success("Review rejected");
      setShowModal(false);
      setAdminNotes("");
    } catch (error) {
      toast.error("Failed to reject review");
    } finally {
      setProcessing(false);
    }
  };

  const handleDelete = async (reviewId) => {
    if (!confirm("Are you sure you want to delete this review?")) return;
    
    try {
      await Review.delete(reviewId);
      setReviews(reviews.filter(r => r.id !== reviewId));
      toast.success("Review deleted");
      setShowModal(false);
    } catch (error) {
      toast.error("Failed to delete review");
    }
  };

  const openReviewModal = (review) => {
    setSelectedReview(review);
    setAdminNotes(review.admin_notes || "");
    setShowModal(true);
  };

  const getStatusBadge = (status) => {
    const configs = {
      pending: { variant: "outline", className: "text-yellow-600 border-yellow-300" },
      approved: { variant: "outline", className: "text-green-600 border-green-300" },
      rejected: { variant: "outline", className: "text-red-600 border-red-300" }
    };
    const config = configs[status] || configs.pending;
    return <Badge variant={config.variant} className={config.className}>{status}</Badge>;
  };

  // Filter reviews
  const filteredReviews = reviews.filter(review => {
    const matchesStatus = filterStatus === "all" || review.status === filterStatus;
    const matchesSearch = !searchTerm || 
      review.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      review.user_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      review.content?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      products[review.product_id]?.name?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  // Stats
  const stats = {
    total: reviews.length,
    pending: reviews.filter(r => r.status === "pending").length,
    approved: reviews.filter(r => r.status === "approved").length,
    rejected: reviews.filter(r => r.status === "rejected").length
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-pink-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Review Moderation</h2>
        <p className="text-gray-600">Manage and moderate customer reviews</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold">{stats.total}</div>
            <div className="text-sm text-gray-500">Total Reviews</div>
          </CardContent>
        </Card>
        <Card className="border-yellow-200">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
            <div className="text-sm text-gray-500">Pending</div>
          </CardContent>
        </Card>
        <Card className="border-green-200">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">{stats.approved}</div>
            <div className="text-sm text-gray-500">Approved</div>
          </CardContent>
        </Card>
        <Card className="border-red-200">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-red-600">{stats.rejected}</div>
            <div className="text-sm text-gray-500">Rejected</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by user, product, or content..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Reviews Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead>Review</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredReviews.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                    No reviews found
                  </TableCell>
                </TableRow>
              ) : (
                filteredReviews.map(review => (
                  <TableRow key={review.id}>
                    <TableCell>
                      <div className="max-w-[150px] truncate">
                        {products[review.product_id]?.name || "Unknown Product"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div className="font-medium">{review.user_name}</div>
                        <div className="text-gray-500 text-xs">{review.user_email}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex">
                        {[1, 2, 3, 4, 5].map(star => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= review.rating
                                ? "text-yellow-400 fill-yellow-400"
                                : "text-gray-300"
                            }`}
                          />
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-[200px] truncate text-sm">
                        {review.title || review.content}
                      </div>
                    </TableCell>
                    <TableCell>{getStatusBadge(review.status)}</TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {format(new Date(review.created_date), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openReviewModal(review)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        {review.status === "pending" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-green-600 border-green-300 hover:bg-green-50"
                              onClick={() => handleApprove(review.id)}
                            >
                              <Check className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-red-600 border-red-300 hover:bg-red-50"
                              onClick={() => {
                                setSelectedReview(review);
                                setShowModal(true);
                              }}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Review Detail Modal */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Review Details</DialogTitle>
          </DialogHeader>
          
          {selectedReview && (
            <div className="space-y-4">
              {/* Product Info */}
              <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                {products[selectedReview.product_id]?.images?.[0] && (
                  <img
                    src={products[selectedReview.product_id].images[0]}
                    alt=""
                    className="w-16 h-16 object-cover rounded"
                  />
                )}
                <div>
                  <h4 className="font-semibold">
                    {products[selectedReview.product_id]?.name || "Unknown Product"}
                  </h4>
                  <p className="text-sm text-gray-500">
                    ${products[selectedReview.product_id]?.price?.toFixed(2)}
                  </p>
                </div>
              </div>

              {/* Review Content */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-semibold">{selectedReview.user_name}</span>
                    <span className="text-gray-500 text-sm ml-2">{selectedReview.user_email}</span>
                  </div>
                  {getStatusBadge(selectedReview.status)}
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex">
                    {[1, 2, 3, 4, 5].map(star => (
                      <Star
                        key={star}
                        className={`w-5 h-5 ${
                          star <= selectedReview.rating
                            ? "text-yellow-400 fill-yellow-400"
                            : "text-gray-300"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-sm text-gray-500">
                    {format(new Date(selectedReview.created_date), 'PPP')}
                  </span>
                </div>

                {selectedReview.title && (
                  <h4 className="font-semibold">{selectedReview.title}</h4>
                )}
                
                <p className="text-gray-700">{selectedReview.content}</p>

                {selectedReview.images?.length > 0 && (
                  <div className="flex gap-2">
                    {selectedReview.images.map((img, i) => (
                      <img
                        key={i}
                        src={img}
                        alt=""
                        className="w-20 h-20 object-cover rounded-lg border cursor-pointer"
                        onClick={() => window.open(img, '_blank')}
                      />
                    ))}
                  </div>
                )}

                <div className="flex gap-4 text-sm">
                  {selectedReview.verified_purchase && (
                    <Badge variant="outline" className="text-green-600">Verified Purchase</Badge>
                  )}
                  {selectedReview.size_purchased && (
                    <Badge variant="outline">Size: {selectedReview.size_purchased}</Badge>
                  )}
                  {selectedReview.fit_feedback && (
                    <Badge variant="outline">Fit: {selectedReview.fit_feedback.replace(/_/g, ' ')}</Badge>
                  )}
                </div>
              </div>

              {/* Admin Notes */}
              <div>
                <label className="text-sm font-medium block mb-2">
                  Admin Notes {selectedReview.status === "pending" && "(required for rejection)"}
                </label>
                <Textarea
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Add notes about this review..."
                  rows={3}
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t">
                {selectedReview.status === "pending" && (
                  <>
                    <Button
                      onClick={() => handleApprove(selectedReview.id)}
                      disabled={processing}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <Check className="w-4 h-4 mr-2" />
                      Approve
                    </Button>
                    <Button
                      onClick={() => handleReject(selectedReview.id)}
                      disabled={processing}
                      variant="destructive"
                    >
                      <X className="w-4 h-4 mr-2" />
                      Reject
                    </Button>
                  </>
                )}
                <Button
                  variant="outline"
                  onClick={() => handleDelete(selectedReview.id)}
                  className="text-red-600 border-red-300 hover:bg-red-50 ml-auto"
                >
                  Delete Review
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}