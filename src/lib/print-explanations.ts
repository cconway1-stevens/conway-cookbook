// Only these exact, manually reviewed explanations are optional in compact print.
// New or changed text prints by default, so a safety instruction is never hidden by a heuristic.
const optional: Record<string,string[]> = {
  "sausage-balls": [
    "Bagged shredded cheese is coated in starch so it won’t clump, and that starch keeps the mix from binding. Stop as soon as it comes together; working it longer makes the balls tough."
  ],
  "roasted-long-hots-and-red-peppers": [
    "The char gives the smoky flavor and loosens the skins. Long hots have thin walls, so they finish well before the thick red peppers.",
    "Resting lets the garlic and salt season the oil, and the peppers soak it up."
  ],
  "roasted-garlic-spaghetti-al-pomodoro": [
    "The spaghetti absorbs some of the tomato sauce as it finishes cooking. A splash of starchy pasta water helps the sauce cling to the noodles."
  ],
  "moms-french-toast": [
    "Thick slices of a long loaf come out oval, and each keeps a ring of crust that turns crunchy in the oven.",
    "Whisking until frothy traps air that bakes into a spongy layer. Custard spooned between the slices soaks the middle of the dish, not only the top.",
    "Use the full 2 sticks of butter. With less, the topping won’t melt together into a crisp praline crust.",
    "Warm syrup holds the melted butter in, and it soaks into the French toast instead of sitting on top."
  ],
  "grandpa-and-grandmas-pique": [
    "Distilled white vinegar keeps the heat and garlic flavors bright and lets the pepper colors show through the bottle."
  ],
  "franks-potato-salad": [
    "Fork tender, not soft: the potatoes are sliced thin later and have to hold together through a day in the brine.",
    "Warm potatoes crumble when you slice them this thin.",
    "Thin slices soak up the brine all the way through. That long soak is what gives a New York deli potato salad its tang."
  ],
  "apple-crumble-pie": [
    "Chilling firms up the butter again after mixing, helping the topping stay crisp and crumbly.",
    "The lower rack helps the bottom crust brown. The lined sheet catches any juices that bubble over.",
    "Thawed dough bends without cracking. Freezing the shaped crust firms it back up so the crimped edge holds its shape as it bakes.",
    "The thin slices soften into the filling and the wedges give it some texture. The lemon juice slows browning and balances the sweetness, the zest adds brightness, and cornstarch thickens the juices as the pie bakes.",
    "Packing the fruit cuts down on gaps as it softens. Smaller crumble clumps crisp more evenly.",
    "The initial high heat sets the crust. The lower temperature gives the fruit time to cook through and helps keep the crumble from burning.",
    "The filling sets as it cools, so it holds together when sliced."
  ]
};
export const printEssentialExplanation = (id: string, why: string) => !optional[id]?.includes(why.trim());
