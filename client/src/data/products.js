
export const categories = [
  { id: 1, name: "Fresh Fruits", icon: "🍎", count: "Seasonal picks" },
  { id: 2, name: "Vegetables", icon: "🥦", count: "Farm fresh" },
  { id: 3, name: "Dairy & Eggs", icon: "🥛", count: "Daily essentials" },
  { id: 4, name: "Bakery", icon: "🥐", count: "Freshly baked" },
  { id: 5, name: "Snacks", icon: "🍿", count: "Something tasty" },
  { id: 6, name: "Beverages", icon: "🧃", count: "Refresh yourself" },
  { id: 7, name: "Staples", icon: "🌾", count: "Kitchen basics" },
  { id: 8, name: "Personal Care", icon: "🧴", count: "Everyday care" },
];

export const products = [
  {
    id: 1,
    name: "Fresh Red Apples",
    category: "Fresh Fruits",
    quantity: "1 kg",
    price: 149,
    oldPrice: 179,
    tag: "Popular",
    image: "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=600",
  },
  {
    id: 2,
    name: "Organic Broccoli",
    category: "Vegetables",
    quantity: "500 g",
    price: 65,
    oldPrice: 79,
    tag: "Fresh",
    image: "https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?w=600",
  },
  {
    id: 3,
    name: "Farm Fresh Milk",
    category: "Dairy & Eggs",
    quantity: "1 litre",
    price:  sixtyFive(),
    oldPrice: 72,
    tag: "Daily essential",
    image: "https://images.unsplash.com/photo-1563636619-e9143da7973b?w=600",
  },
  {
    id: 4,
    name: "Whole Wheat Bread",
    category: "Bakery",
    quantity: "400 g",
    price: 45,
    oldPrice: 55,
    tag: "Freshly baked",
    image: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600",
  },
];

function sixtyFive() {
  return 65;
}
