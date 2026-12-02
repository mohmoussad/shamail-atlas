import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  AppBar,
  Box,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import BackupOutlinedIcon from "@mui/icons-material/BackupOutlined";
import MenuIcon from "@mui/icons-material/Menu";
import AutoStoriesOutlinedIcon from "@mui/icons-material/AutoStoriesOutlined";
import CloudOffOutlinedIcon from "@mui/icons-material/CloudOffOutlined";
import { useAppMode } from "./data/context";

const drawerWidth = 272;

const navigation = [
  { path: "/", label: "الرئيسية", icon: <HomeOutlinedIcon />, exact: true },
  { path: "/dashboard", label: "لوحة التحكم", icon: <DashboardOutlinedIcon /> },
  { path: "/methodology", label: "كيف بُنيت الخريطة؟", icon: <InfoOutlinedIcon /> },
  { path: "/narrators", label: "الرواة", icon: <PeopleOutlineIcon /> },
  { path: "/chapters", label: "الأبواب", icon: <MenuBookOutlinedIcon /> },
  { path: "/hadiths", label: "الأحاديث والأسانيد", icon: <ArticleOutlinedIcon /> },
  { path: "/graph", label: "خريطة الأسانيد", icon: <AutoStoriesOutlinedIcon /> },
  { path: "/analytics/narrators", label: "إحصائيات الرواة", icon: <PeopleOutlineIcon /> },
  {
    path: "/data",
    label: "النسخ والبيانات",
    icon: <BackupOutlinedIcon />,
    adminOnly: true,
  },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const mode = useAppMode();
  const visibleNavigation = navigation.filter(
    (item) => !item.adminOnly || mode === "admin",
  );
  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Box sx={{ px: 2.5, py: 3 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: 2.5,
              display: "grid",
              placeItems: "center",
              bgcolor: "rgba(196, 158, 100, 0.16)",
              color: "#e5c693",
            }}
          >
            <AutoStoriesOutlinedIcon />
          </Box>
          <Box>
            <Typography
              sx={{
                color: "#f4efe4",
                fontWeight: 700,
                fontSize: "1.05rem",
                lineHeight: 1.5,
              }}
            >
              أطلس أسانيد
            </Typography>
            <Typography
              sx={{ color: "rgba(244, 239, 228, 0.68)", fontSize: "0.82rem" }}
            >
              الشمائل المحمدية
            </Typography>
          </Box>
        </Box>
      </Box>

      <Divider sx={{ borderColor: "rgba(255,255,255,0.09)", mx: 2 }} />

      <List sx={{ px: 1.5, py: 2 }}>
        {visibleNavigation.map((item) => {
          const isActive = item.exact
            ? location.pathname === item.path
            : location.pathname.startsWith(item.path);
          return (
            <ListItemButton
              key={item.path}
              component={NavLink}
              to={item.path}
              end={item.exact}
              onClick={onNavigate}
              sx={{
                borderRadius: 2,
                mb: 0.5,
                color: isActive ? "#ffffff" : "rgba(244, 239, 228, 0.72)",
                bgcolor: isActive ? "rgba(255,255,255,0.1)" : "transparent",
                "&:hover": { bgcolor: "rgba(255,255,255,0.07)" },
                "& .MuiListItemIcon-root": {
                  color: isActive ? "#e5c693" : "rgba(244, 239, 228, 0.55)",
                  minWidth: 38,
                },
              }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText
                primary={item.label}
                primaryTypographyProps={{ fontSize: "0.94rem", fontWeight: isActive ? 700 : 500 }}
              />
            </ListItemButton>
          );
        })}
      </List>

      <Box sx={{ mt: "auto", p: 2 }}>
        <Box
          sx={{
            borderRadius: 2,
            p: 1.5,
            bgcolor: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.08)",
            display: "flex",
            gap: 1,
            alignItems: "flex-start",
          }}
        >
          <CloudOffOutlinedIcon sx={{ fontSize: 18, color: "#c9b487", mt: 0.2 }} />
          <Box>
            <Typography sx={{ color: "#f4efe4", fontSize: "0.78rem", fontWeight: 600 }}>
              {mode === "public" ? "نسخة منشورة للقراءة" : "بيانات محلية بالكامل"}
            </Typography>
            <Typography sx={{ color: "rgba(244,239,228,0.55)", fontSize: "0.72rem" }}>
              {mode === "public"
                ? "ملفات JSON ثابتة بلا خادم"
                : "لا اتصال بخدمات خارجية"}
            </Typography>
          </Box>
        </Box>
        <Typography
          sx={{ color: "rgba(244,239,228,0.38)", fontSize: "0.7rem", mt: 1.5, px: 0.5 }}
        >
          أطلس أسانيد الشمائل المحمدية · v0.1
        </Typography>
      </Box>
    </Box>
  );
}

export function AppLayout() {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        flexDirection: { xs: "column", md: "row" },
      }}
    >
      {isDesktop ? (
        <Drawer
          variant="permanent"
          anchor="left"
          open
          sx={{
            width: drawerWidth,
            flexShrink: 0,
            "& .MuiDrawer-paper": {
              width: drawerWidth,
              boxSizing: "border-box",
              bgcolor: "#103f35",
              border: "none",
            },
          }}
        >
          <SidebarContent />
        </Drawer>
      ) : (
        <>
          <AppBar
            position="sticky"
            color="inherit"
            sx={{
              bgcolor: "background.paper",
              borderBottom: "1px solid",
              borderColor: "divider",
            }}
          >
            <Toolbar sx={{ justifyContent: "space-between" }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <IconButton
                  edge="start"
                  onClick={() => setMobileOpen(true)}
                  aria-label="فتح القائمة"
                >
                  <MenuIcon />
                </IconButton>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  أطلس أسانيد الشمائل
                </Typography>
              </Box>
              <Tooltip title="بيانات محلية">
                <CloudOffOutlinedIcon sx={{ color: "text.secondary" }} />
              </Tooltip>
            </Toolbar>
          </AppBar>
          <Drawer
            variant="temporary"
            anchor="left"
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{
              "& .MuiDrawer-paper": {
                width: drawerWidth,
                bgcolor: "#103f35",
                border: "none",
              },
            }}
          >
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </Drawer>
        </>
      )}

      <Box component="main" sx={{ flex: 1, minWidth: 0 }}>
        <Box
          key={location.pathname}
          sx={{
            px: { xs: 2, sm: 3, lg: 5 },
            py: { xs: 2.5, lg: 4 },
            maxWidth: 1500,
            mx: "auto",
          }}
        >
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
