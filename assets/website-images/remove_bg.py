import os
from PIL import Image

def make_transparent(img_path):
    try:
        img = Image.open(img_path).convert("RGBA")
        datas = img.getdata()
        
        new_data = []
        for item in datas:
            # If the pixel is mostly white, make it transparent
            if item[0] > 230 and item[1] > 230 and item[2] > 230:
                new_data.append((255, 255, 255, 0))
            else:
                new_data.append(item)
        
        img.putdata(new_data)
        img.save(img_path, "PNG")
        print(f"Processed {img_path}")
    except Exception as e:
        print(f"Failed to process {img_path}: {e}")

if __name__ == "__main__":
    for i in range(1, 13):
        path = f"{i}.png"
        if os.path.exists(path):
            make_transparent(path)
