// One size chart for the Size Guide page and the "Find my size" tool.
// Body measurements in inches, [min, max] per size.
export const SIZE_CHART = {
  women: {
    title: "Women",
    finder: ["bust", "waist", "hips"],
    columns: [["bust", "Bust"], ["waist", "Waist"], ["hips", "Hips"]],
    sizes: [
      { size: "XS", bust: [32, 33], waist: [24, 25], hips: [34, 35] },
      { size: "S", bust: [34, 35], waist: [26, 27], hips: [36, 37] },
      { size: "M", bust: [36, 37], waist: [28, 29], hips: [38, 39] },
      { size: "L", bust: [38, 40], waist: [30, 32], hips: [40, 42] },
      { size: "XL", bust: [41, 43], waist: [33, 35], hips: [43, 45] }
    ]
  },
  men: {
    title: "Men",
    finder: ["chest", "waist"],
    columns: [["chest", "Chest"], ["waist", "Waist"], ["neck", "Neck"]],
    sizes: [
      { size: "S", chest: [34, 36], waist: [28, 30], neck: [14, 14.5] },
      { size: "M", chest: [38, 40], waist: [32, 34], neck: [15, 15.5] },
      { size: "L", chest: [42, 44], waist: [36, 38], neck: [16, 16.5] },
      { size: "XL", chest: [46, 48], waist: [40, 42], neck: [17, 17.5] },
      { size: "XXL", chest: [50, 52], waist: [44, 46], neck: [18, 18.5] }
    ]
  },
  kids: {
    title: "Kids",
    finder: ["height"],
    columns: [["age", "Age"], ["height", "Height"], ["weight", "Weight (lb)"]],
    sizes: [
      { size: "2-3Y", age: "2–3 years", height: [33, 38], weight: [24, 32] },
      { size: "4-5Y", age: "4–5 years", height: [39, 44], weight: [33, 42] },
      { size: "6-7Y", age: "6–7 years", height: [45, 49], weight: [43, 55] },
      { size: "8-9Y", age: "8–9 years", height: [50, 54], weight: [56, 70] },
      { size: "10-11Y", age: "10–11 years", height: [55, 58], weight: [71, 85] },
      { size: "12-13Y", age: "12–13 years", height: [59, 62], weight: [86, 100] }
    ]
  }
};

export const MEASURE_HOW = {
  bust: "Around the fullest part of your bust, tape level under the arms.",
  chest: "Around the fullest part of your chest, tape level under the arms.",
  waist: "Around your natural waist — the narrowest part, just above the belly button.",
  hips: "Around the fullest part of your hips, feet together.",
  neck: "Around the base of the neck, one finger under the tape.",
  height: "Standing straight against a wall, without shoes."
};

export const FIT_LABELS = { slim: "Slim fit", regular: "Regular fit", relaxed: "Relaxed fit" };
