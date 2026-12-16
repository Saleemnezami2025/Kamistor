import React, { useState, useEffect } from "react";
import { Review } from "@/api/entities";
import { User } from "@/api/entities";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Star, ThumbsUp, CheckCircle, ChevronDown, Camera } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export default function ReviewList({ productId, onWriteReview }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [sortBy, setSortBy] = useState("recent");

  useEffect(() => {
    loadReviews();
    loadUser();
  }, [productId]);

  const loadUser = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setUser(null);
      return;
    }
    
    try {
      const currentUser = await User.me();
      setUser(currentUser);
    } catch (e) {
      setUser(null);
    }
  };

  const loadReviews = async () => {
    setLoading(true);
    try {
      const allReviews = await Review.filter({ 
        product_id: productId,
        status: "approved"
      }, '-created_date');
      setReviews(allReviews);
    } catch (error) {
      console.error("Error loading reviews:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleHelpful = async (reviewId) => {
    if (!user) {
      toast.error("Please login to mark reviews as helpful");
      return;
    }
    
    try {
      const { helpful_count } = await Review.markHelpful(reviewId);
      setReviews(reviews.map(r =>
        r.id === reviewId ? { ...r, helpful_count } : r
      ));
      toast.success("Thanks for your feedback!");
    } catch (error) {
      toast.error("Failed to update");
    }
  };

  // Calculate stats
  const totalReviews = reviews.length;
  const averageRating = totalReviews > 0 
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews 
    : 0;
  
  const ratingCounts = [5, 4, 3, 2, 1].map(rating => ({
    rating,
    count: reviews.filter(r => r.rating === rating).length,
    percentage: totalReviews > 0 
      ? (reviews.filter(r => r.rating === rating).length / totalReviews) * 100 
      : 0
  }));

  const fitStats = {
    runs_small: reviews.filter(r => r.fit_feedback === 'runs_small').length,
    true_to_size: reviews.filter(r => r.fit_feedback === 'true_to_size').length,
    runs_large: reviews.filter(r => r.fit_feedback === 'runs_large').length
  };
  const totalFitFeedback = fitStats.runs_small + fitStats.true_to_size + fitStats.runs_large;

  // Sort reviews
  const sortedReviews = [...reviews].sort((a, b) => {
    if (sortBy === "recent") return new Date(b.created_date) - new Date(a.created_date);
    if (sortBy === "helpful") return (b.helpful_count || 0) - (a.helpful_count || 0);
    if (sortBy === "highest") return b.rating - a.rating;
    if (sortBy === "lowest") return a.rating - b.rating;
    return 0;
  });

  const displayedReviews = showAll ? sortedReviews : sortedReviews.slice(0, 5);

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="h-4 bg-gray-200 rounded w-1/4 mb-4" />
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
              <div className="h-4 bg-gray-200 rounded w-1/2" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  // No reviews yet: a friendly empty state instead of a "0.0" score that reads like a bad rating
  if (totalReviews === 0) {
    return (
      <div className="rounded-xl border border-dashed border-pink-200 bg-pink-50/40 p-8 text-center">
        <Star className="mx-auto h-8 w-8 text-pink-300" aria-hidden="true" />
        <p className="mt-3 font-semibold text-gray-900">No reviews yet</p>
        <p className="mt-1 text-sm text-gray-600">Bought this piece? Your review helps other shoppers choose.</p>
        {onWriteReview && (
          <Button onClick={onWriteReview} className="mt-4 bg-pink-600 hover:bg-pink-700">Write the first review</Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Summary Section */}
      <div className="grid md:grid-cols-3 gap-6">
        {/* Overall Rating */}
        <Card>
          <CardContent className="p-6 text-center">
            <div className="text-5xl font-bold text-gray-900 mb-2">
              {averageRating.toFixed(1)}
            </div>
            <div className="flex justify-center gap-1 mb-2">
              {[1, 2, 3, 4, 5].map(star => (
                <Star
                  key={star}
                  className={`w-5 h-5 ${
                    star <= Math.round(averageRating)
                      ? "text-yellow-400 fill-yellow-400"
                      : "text-gray-300"
                  }`}
                />
              ))}
            </div>
            <p className="text-gray-600">{totalReviews} reviews</p>
          </CardContent>
        </Card>

        {/* Rating Breakdown */}
        <Card>
          <CardContent className="p-6">
            <h4 className="font-semibold mb-3">Rating Breakdown</h4>
            <div className="space-y-2">
              {ratingCounts.map(({ rating, count, percentage }) => (
                <div key={rating} className="flex items-center gap-2">
                  <span className="text-sm w-6">{rating}★</span>
                  <Progress value={percentage} className="flex-1 h-2" />
                  <span className="text-sm text-gray-500 w-8">{count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Fit Feedback */}
        {totalFitFeedback > 0 && (
          <Card>
            <CardContent className="p-6">
              <h4 className="font-semibold mb-3">Size & Fit</h4>
              <div className="flex justify-between text-sm">
                <div className="text-center">
                  <div className="font-bold text-lg">{Math.round((fitStats.runs_small / totalFitFeedback) * 100)}%</div>
                  <div className="text-gray-500">Runs Small</div>
                </div>
                <div className="text-center">
                  <div className="font-bold text-lg text-green-600">{Math.round((fitStats.true_to_size / totalFitFeedback) * 100)}%</div>
                  <div className="text-gray-500">True to Size</div>
                </div>
                <div className="text-center">
                  <div className="font-bold text-lg">{Math.round((fitStats.runs_large / totalFitFeedback) * 100)}%</div>
                  <div className="text-gray-500">Runs Large</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Write Review Button */}
      {onWriteReview && (
        <div className="flex justify-between items-center">
          <Button onClick={onWriteReview} className="bg-pink-600 hover:bg-pink-700">
            Write a Review
          </Button>
          
          {totalReviews > 0 && (
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="border rounded-md px-3 py-2 text-sm"
            >
              <option value="recent">Most Recent</option>
              <option value="helpful">Most Helpful</option>
              <option value="highest">Highest Rated</option>
              <option value="lowest">Lowest Rated</option>
            </select>
          )}
        </div>
      )}

      {/* Reviews List */}
      {totalReviews === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Star className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Reviews Yet</h3>
            <p className="text-gray-600 mb-4">Be the first to review this product!</p>
            {onWriteReview && (
              <Button onClick={onWriteReview} className="bg-pink-600 hover:bg-pink-700">
                Write a Review
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {displayedReviews.map(review => (
            <Card key={review.id}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold">{review.user_name}</span>
                      {review.verified_purchase && (
                        <Badge variant="outline" className="text-green-600 border-green-200">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Verified Purchase
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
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
                      <span className="text-sm text-gray-500">
                        {format(new Date(review.created_date), 'MMM d, yyyy')}
                      </span>
                    </div>
                  </div>
                  {review.size_purchased && (
                    <Badge variant="secondary">Size: {review.size_purchased}</Badge>
                  )}
                </div>

                {review.title && (
                  <h4 className="font-semibold mb-2">{review.title}</h4>
                )}
                
                <p className="text-gray-700 mb-3">{review.content}</p>

                {review.fit_feedback && (
                  <Badge variant="outline" className="mb-3">
                    Fit: {review.fit_feedback.replace(/_/g, ' ')}
                  </Badge>
                )}

                {review.images && review.images.length > 0 && (
                  <div className="flex gap-2 mb-3">
                    {review.images.map((img, i) => (
                      <img
                        key={i}
                        src={img}
                        alt=""
                        className="w-16 h-16 object-cover rounded-lg border cursor-pointer hover:opacity-80"
                        onClick={() => window.open(img, '_blank')}
                      />
                    ))}
                  </div>
                )}

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleHelpful(review.id)}
                  className="text-gray-500 hover:text-pink-600"
                >
                  <ThumbsUp className="w-4 h-4 mr-1" />
                  Helpful ({review.helpful_count || 0})
                </Button>
              </CardContent>
            </Card>
          ))}

          {sortedReviews.length > 5 && !showAll && (
            <Button
              variant="outline"
              onClick={() => setShowAll(true)}
              className="w-full"
            >
              <ChevronDown className="w-4 h-4 mr-2" />
              Show All {sortedReviews.length} Reviews
            </Button>
          )}
        </div>
      )}
    </div>
  );
}