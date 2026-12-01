import { createTheme } from "@mui/material/styles";

const fontFamily = [
  '"Noto Sans Arabic Variable"',
  '"Segoe UI"',
  "Tahoma",
  "sans-serif",
].join(", ");

export const theme = createTheme({
  direction: "rtl",
  palette: {
    mode: "light",
    primary: {
      main: "#115c4c",
      dark: "#0b4035",
      light: "#3d7f70",
      contrastText: "#ffffff",
    },
    secondary: {
      main: "#a87634",
      dark: "#7c5522",
      light: "#c39a61",
    },
    background: {
      default: "#f5f2eb",
      paper: "#fffdf9",
    },
    text: {
      primary: "#1e2b27",
      secondary: "#5f6b66",
    },
    divider: "#e5dfd3",
    success: { main: "#2e7d5b" },
    warning: { main: "#b26a1b" },
    error: { main: "#b23b3b" },
    info: { main: "#3b6d8c" },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily,
    h1: { fontSize: "2rem", fontWeight: 700, lineHeight: 1.5 },
    h2: { fontSize: "1.65rem", fontWeight: 700, lineHeight: 1.5 },
    h3: { fontSize: "1.4rem", fontWeight: 700, lineHeight: 1.5 },
    h4: { fontSize: "1.65rem", fontWeight: 700, lineHeight: 1.5 },
    h5: { fontSize: "1.3rem", fontWeight: 700, lineHeight: 1.6 },
    h6: { fontSize: "1.08rem", fontWeight: 700, lineHeight: 1.6 },
    body1: { fontSize: "0.98rem", lineHeight: 1.9 },
    body2: { fontSize: "0.88rem", lineHeight: 1.8 },
    button: { textTransform: "none", fontWeight: 600 },
    subtitle2: { fontWeight: 600 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: "#f5f2eb",
          minWidth: 320,
        },
        "::selection": {
          backgroundColor: "rgba(17, 92, 76, 0.18)",
        },
        "*": {
          scrollbarWidth: "thin",
          scrollbarColor: "#c9c1b2 transparent",
        },
        "*::-webkit-scrollbar": { width: 8, height: 8 },
        "*::-webkit-scrollbar-thumb": {
          backgroundColor: "#c9c1b2",
          borderRadius: 8,
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 10, paddingInline: 18 },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          border: "1px solid #e7e1d6",
          boxShadow: "0 1px 2px rgba(32, 45, 40, 0.04)",
        },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
    },
    MuiTextField: {
      defaultProps: { size: "small" },
    },
    MuiSelect: {
      defaultProps: { size: "small" },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontWeight: 700,
          backgroundColor: "#f8f5ef",
          color: "#3b4a45",
          whiteSpace: "nowrap",
        },
        root: { borderColor: "#ece6db" },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600 },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: { borderRadius: 16, backgroundImage: "none" },
      },
    },
    MuiTooltip: {
      defaultProps: { arrow: true },
    },
  },
});
