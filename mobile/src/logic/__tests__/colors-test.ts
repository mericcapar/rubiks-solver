import { classifyByCenters, classifyColor, rgbToHsv, type RGB } from "@/logic/colors";

describe("rgbToHsv", () => {
  it("uses OpenCV's ranges (H 0-179, S and V 0-255)", () => {
    expect(rgbToHsv([255, 0, 0])).toEqual([0, 255, 255]); // red
    expect(rgbToHsv([0, 255, 0])).toEqual([60, 255, 255]); // green
    expect(rgbToHsv([0, 0, 255])).toEqual([120, 255, 255]); // blue
    expect(rgbToHsv([255, 255, 255])).toEqual([0, 0, 255]); // white
  });
});

describe("classifyColor", () => {
  it("names the cube colors", () => {
    expect(classifyColor([240, 240, 240])).toBe("white");
    expect(classifyColor([196, 30, 58])).toBe("red");
    expect(classifyColor([255, 88, 0])).toBe("orange");
    expect(classifyColor([255, 213, 0])).toBe("yellow");
    expect(classifyColor([0, 158, 96])).toBe("green");
    expect(classifyColor([0, 81, 186])).toBe("blue");
  });
});

describe("classifyByCenters", () => {
  it("gives each sticker the color of the closest center", () => {
    // Two faces only, under a warm light: white looks a bit yellow.
    const raw: Record<"U" | "D", RGB[]> = {
      U: Array(9).fill([235, 225, 200]),
      D: Array(9).fill([230, 190, 30]),
    };
    raw.U[0] = [228, 186, 40]; // a yellow sticker on the white face
    const result = classifyByCenters(raw, { U: "white", D: "yellow" });
    expect(result.U[0]).toBe("yellow");
    expect(result.U.slice(1)).toEqual(Array(8).fill("white"));
    expect(result.D).toEqual(Array(9).fill("yellow"));
  });
});
