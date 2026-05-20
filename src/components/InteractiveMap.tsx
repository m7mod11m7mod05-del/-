import { useState, useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { mysql } from "@/integrations/mysql/client";
import { useI18n } from "@/contexts/I18nContext";
import "leaflet/dist/leaflet.css";

const countries: Record<string, { name_ar: string; name_en: string; center: [number, number]; zoom: number; regions: Record<string, [number, number]> }> = {
  egypt: {
    name_ar: "مصر", name_en: "Egypt", center: [26.8206, 30.8025], zoom: 6,
    regions: {
      "القاهرة": [30.0444, 31.2357], "الإسكندرية": [31.2001, 29.9187], "الجيزة": [30.0131, 31.2089],
      "أسيوط": [27.1810, 31.1837], "الأقصر": [25.6872, 32.6396], "أسوان": [24.0889, 32.8998],
      "المنصورة": [31.0409, 31.3785], "طنطا": [30.7865, 31.0004], "بورسعيد": [31.2565, 32.2841],
      "السويس": [29.9668, 32.5498], "المنيا": [28.1099, 30.7503], "سوهاج": [26.5591, 31.6948],
      "الفيوم": [29.3084, 30.8428], "بني سويف": [29.0661, 31.0994], "شرم الشيخ": [27.9158, 34.3300],
    },
  },
  saudi: {
    name_ar: "السعودية", name_en: "Saudi Arabia", center: [23.8859, 45.0792], zoom: 5,
    regions: {
      "الرياض": [24.7136, 46.6753], "جدة": [21.4858, 39.1925], "الدمام": [26.3927, 49.9777],
      "مكة المكرمة": [21.3891, 39.8579], "المدينة المنورة": [24.5247, 39.5692], "أبها": [18.2164, 42.5053],
      "تبوك": [28.3998, 36.5716], "حائل": [27.5114, 41.7208], "القصيم": [26.3267, 43.9750],
    },
  },
  uae: {
    name_ar: "الإمارات", name_en: "UAE", center: [23.4241, 53.8478], zoom: 7,
    regions: {
      "أبوظبي": [24.4539, 54.3773], "دبي": [25.2048, 55.2708], "الشارقة": [25.3463, 55.4209],
      "عجمان": [25.4052, 55.5136], "رأس الخيمة": [25.7895, 55.9432], "الفجيرة": [25.1288, 56.3265],
    },
  },
  jordan: {
    name_ar: "الأردن", name_en: "Jordan", center: [30.5852, 36.2384], zoom: 7,
    regions: {
      "عمان": [31.9454, 35.9284], "إربد": [32.5568, 35.8469], "الزرقاء": [32.0728, 36.0880],
      "العقبة": [29.5267, 35.0078], "الكرك": [31.1854, 35.7047],
    },
  },
};

const MapUpdater = ({ center, zoom }: { center: [number, number]; zoom: number }) => {
  const map = useMap();
  useEffect(() => { map.setView(center, zoom, { animate: true }); }, [center, zoom, map]);
  return null;
};

interface InteractiveMapProps { className?: string; }

const InteractiveMap = ({ className }: InteractiveMapProps) => {
  const { t, lang } = useI18n();
  const [selectedCountry, setSelectedCountry] = useState("egypt");
  const [projectsByRegion, setProjectsByRegion] = useState<Record<string, number>>({});

  useEffect(() => {
    const fetchRealData = async () => {
      const { data } = await mysql
        .from("projects")
        .select("region, country")
        .eq("country", selectedCountry);
      
      const counts: Record<string, number> = {};
      const country = countries[selectedCountry];
      // Initialize all regions to 0
      Object.keys(country.regions).forEach(r => { counts[r] = 0; });
      
      if (data) {
        data.forEach((p: any) => {
          if (p.region && counts[p.region] !== undefined) {
            counts[p.region] = (counts[p.region] || 0) + 1;
          }
        });
      }
      setProjectsByRegion(counts);
    };
    fetchRealData();
  }, [selectedCountry]);

  const country = countries[selectedCountry];
  const maxProjects = Math.max(...Object.values(projectsByRegion), 1);

  return (
    <div className={`bg-card rounded-2xl border border-border overflow-hidden ${className || ""}`}>
      <div className="p-4 border-b border-border flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-lg font-bold text-foreground">
          {lang === "ar" ? "التوزيع الجغرافي للمشاريع" : "Geographic Distribution"}
        </h3>
        <select
          value={selectedCountry}
          onChange={(e) => setSelectedCountry(e.target.value)}
          className="bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground outline-none"
        >
          {Object.entries(countries).map(([key, c]) => (
            <option key={key} value={key}>{lang === "ar" ? c.name_ar : c.name_en}</option>
          ))}
        </select>
      </div>
      <div className="h-[450px]">
        <MapContainer center={country.center} zoom={country.zoom} className="h-full w-full" zoomControl={true} scrollWheelZoom={true}>
          <MapUpdater center={country.center} zoom={country.zoom} />
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {Object.entries(country.regions).map(([name, coords]) => {
            const count = projectsByRegion[name] || 0;
            const radius = 8 + (count / maxProjects) * 20;
            const opacity = 0.4 + (count / maxProjects) * 0.5;
            return (
              <CircleMarker key={name} center={coords} radius={radius} pathOptions={{ fillColor: "hsl(217, 91%, 60%)", fillOpacity: opacity, color: "hsl(217, 91%, 50%)", weight: 2 }}>
                <Popup>
                  <div className="text-center font-tajawal">
                    <strong className="text-base">{name}</strong><br />
                    <span className="text-sm">{count} {lang === "ar" ? "مشروع" : "projects"}</span>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
};

export default InteractiveMap;