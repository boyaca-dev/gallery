import os
import json

def get_image_files(images_folder='boyaconf-2025'):
    valid_extensions = {'.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'}
    
    if not os.path.exists(images_folder):
        print(f"❌ Error: folder '{images_folder}' does not exist")
        print(f"Please create the folder and add images")
        return []
    
    image_files = []
    for filename in os.listdir(images_folder):
        if os.path.isfile(os.path.join(images_folder, filename)):
            ext = os.path.splitext(filename)[1].lower()
            if ext in valid_extensions:
                image_files.append(filename)
    
    
    image_files.sort()
    return image_files

def generate_html(image_files):
    """Genera el HTML completo con las imágenes"""
    
    # Convertir lista de imágenes a formato JavaScript
    images_js = json.dumps(image_files, indent=12)
    
    html_template = f'''<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Galería BoyaConf 2025</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap" rel="stylesheet">
    <style>
        * {{
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }}

        body {{
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
            background-color: #1a1a1a;
            padding: 20px;
        }}

        h1 {{
            text-align: center;
            color: #e0e0e0;
            margin-bottom: 30px;
        }}

        .gallery {{
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
            gap: 20px;
            max-width: 1200px;
            margin: 0 auto;
        }}

        .gallery-item {{
            position: relative;
            overflow: hidden;
            border-radius: 8px;
            cursor: pointer;
            aspect-ratio: 1;
            background-color: #2a2a2a;
        }}

        .gallery-item img {{
            width: 100%;
            height: 100%;
            object-fit: cover;
            transition: transform 0.3s ease;
        }}

        .gallery-item:hover img {{
            transform: scale(1.05);
        }}

        .lightbox {{
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background-color: rgba(0, 0, 0, 0.95);
            z-index: 1000;
            justify-content: center;
            align-items: center;
        }}

        .lightbox.active {{
            display: flex;
        }}

        .lightbox-content {{
            position: relative;
            max-width: 90%;
            max-height: 90%;
            display: flex;
            justify-content: center;
            align-items: center;
        }}

        .lightbox-content img {{
            max-width: 100%;
            max-height: 90vh;
            object-fit: contain;
        }}

        .lightbox-close {{
            position: absolute;
            top: 20px;
            right: 40px;
            color: white;
            font-size: 40px;
            cursor: pointer;
            z-index: 1001;
            background: none;
            border: none;
            transition: transform 0.2s;
        }}

        .lightbox-close:hover {{
            transform: scale(1.2);
        }}

        .lightbox-nav {{
            position: absolute;
            top: 50%;
            transform: translateY(-50%);
            color: white;
            font-size: 50px;
            cursor: pointer;
            background: rgba(255, 255, 255, 0.1);
            border: none;
            padding: 20px;
            border-radius: 5px;
            transition: background 0.3s;
            z-index: 1001;
        }}

        .lightbox-nav:hover {{
            background: rgba(255, 255, 255, 0.2);
        }}

        .lightbox-prev {{
            left: 20px;
        }}

        .lightbox-next {{
            right: 20px;
        }}

        .download-btn {{
            position: absolute;
            bottom: 30px;
            right: 40px;
            background-color: #007bff;
            color: white;
            padding: 12px 24px;
            border: none;
            border-radius: 5px;
            cursor: pointer;
            font-size: 16px;
            text-decoration: none;
            transition: background-color 0.3s;
            z-index: 1001;
        }}

        .download-btn:hover {{
            background-color: #0056b3;
        }}

        .loading {{
            text-align: center;
            padding: 40px;
            color: #666;
            font-size: 18px;
        }}

        @media (max-width: 768px) {{
            .gallery {{
                grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
                gap: 10px;
            }}

            .lightbox-nav {{
                font-size: 30px;
                padding: 10px;
            }}

            .lightbox-close {{
                font-size: 30px;
                right: 20px;
            }}

            .download-btn {{
                bottom: 20px;
                right: 20px;
                padding: 8px 16px;
                font-size: 14px;
            }}
        }}
    </style>
</head>
<body>
    <h1>Galería BoyaConf 2025</h1>
    
    <div class="gallery" id="gallery">
        <div class="loading">Loading images...</div>
    </div>

    <div class="lightbox" id="lightbox">
        <button class="lightbox-close" onclick="closeLightbox()">&times;</button>
        <button class="lightbox-nav lightbox-prev" onclick="changeImage(-1)">&#10094;</button>
        <div class="lightbox-content">
            <img id="lightbox-img" src="" alt="">
        </div>
        <button class="lightbox-nav lightbox-next" onclick="changeImage(1)">&#10095;</button>
        <a id="download-link" class="download-btn" download>Download Original</a>
    </div>

    <script>
        let currentIndex = 0;
        let images = [];

        const imageFiles = {images_js};

        function loadGallery() {{
            const gallery = document.getElementById('gallery');
            gallery.innerHTML = '';
            
            imageFiles.forEach((filename, index) => {{
                const imagePath = `boyaconf-2025/${{filename}}`;
                
                const galleryItem = document.createElement('div');
                galleryItem.className = 'gallery-item';
                galleryItem.setAttribute('data-index', index);
                
                const img = document.createElement('img');
                img.src = imagePath;
                img.alt = filename;
                img.onerror = function() {{
                    console.log(`Failed to load: ${{filename}}`);
                    this.parentElement.style.display = 'none';
                }};
                
                galleryItem.appendChild(img);
                gallery.appendChild(galleryItem);
                
                images.push(imagePath);
                
                galleryItem.addEventListener('click', function() {{
                    currentIndex = parseInt(this.getAttribute('data-index'));
                    openLightbox();
                }});
            }});
            
            if (images.length === 0) {{
                gallery.innerHTML = '<div class="loading">No se encontraron imágenes</div>';
            }}
        }}

        const lightbox = document.getElementById('lightbox');
        const lightboxImg = document.getElementById('lightbox-img');
        const downloadLink = document.getElementById('download-link');

        function openLightbox() {{
            lightboxImg.src = images[currentIndex];
            downloadLink.href = images[currentIndex];
            downloadLink.download = images[currentIndex].split('/').pop();
            lightbox.classList.add('active');
            document.body.style.overflow = 'hidden';
        }}

        function closeLightbox() {{
            lightbox.classList.remove('active');
            document.body.style.overflow = 'auto';
        }}

        function changeImage(direction) {{
            currentIndex += direction;
            
            if (currentIndex < 0) {{
                currentIndex = images.length - 1;
            }} else if (currentIndex >= images.length) {{
                currentIndex = 0;
            }}
            
            openLightbox();
        }}

        document.addEventListener('keydown', function(e) {{
            if (e.key === 'Escape') {{
                closeLightbox();
            }} else if (e.key === 'ArrowLeft') {{
                changeImage(-1);
            }} else if (e.key === 'ArrowRight') {{
                changeImage(1);
            }}
        }});

        lightbox.addEventListener('click', function(e) {{
            if (e.target === lightbox) {{
                closeLightbox();
            }}
        }});

        loadGallery();
    </script>
</body>
</html>'''
    
    return html_template

def main():
    print("🖼️  Gallery images generator")
    print("=" * 50)
    
    image_files = get_image_files('boyaconf-2025')
    
    if not image_files:
        print("\n⚠️  No images founded")
        return
    
    print(f"\n✅ {len(image_files)} images founded:")
    for i, img in enumerate(image_files, 1):
        print(f"   {i}. {img}")
    
    html_content = generate_html(image_files)
    
    with open('index.html', 'w', encoding='utf-8') as f:
        f.write(html_content)
    
    print(f"\n✅ Gallery created successfully!")
    print(f"📄 File created: index.html")

if __name__ == "__main__":
    main()
