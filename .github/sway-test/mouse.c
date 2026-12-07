/* mouse virtuale che resta collegato (wlrctl ne crea uno a ogni comando e il clic si perde).
   Comandi da stdin: "move X Y" (pixel dello schermo LARGHEZZA×ALTEZZA), "click", "sleep MS". */
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <unistd.h>
#include <wayland-client.h>
#include "vp.h"
static struct wl_seat *seat; static struct zwlr_virtual_pointer_manager_v1 *mgr;
static void glob(void *d, struct wl_registry *r, uint32_t n, const char *i, uint32_t v) {
  if (!strcmp(i, "wl_seat")) seat = wl_registry_bind(r, n, &wl_seat_interface, 1);
  if (!strcmp(i, "zwlr_virtual_pointer_manager_v1")) mgr = wl_registry_bind(r, n, &zwlr_virtual_pointer_manager_v1_interface, 1);
}
static void tolto(void *d, struct wl_registry *r, uint32_t n) {}
static const struct wl_registry_listener rl = { glob, tolto };
int main(int argc, char **argv) {
  unsigned W = argc > 2 ? atoi(argv[1]) : 1280, H = argc > 2 ? atoi(argv[2]) : 720;
  struct wl_display *dpy = wl_display_connect(NULL);
  if (!dpy) { fprintf(stderr, "niente display\n"); return 1; }
  struct wl_registry *reg = wl_display_get_registry(dpy);
  wl_registry_add_listener(reg, &rl, NULL); wl_display_roundtrip(dpy);
  if (!mgr) { fprintf(stderr, "niente virtual pointer\n"); return 1; }
  struct zwlr_virtual_pointer_v1 *p = zwlr_virtual_pointer_manager_v1_create_virtual_pointer(mgr, seat);
  wl_display_roundtrip(dpy); usleep(300000); wl_display_roundtrip(dpy);
  char riga[128]; unsigned t = 1;
  while (fgets(riga, sizeof riga, stdin)) {
    unsigned x, y, ms;
    if (sscanf(riga, "move %u %u", &x, &y) == 2) { zwlr_virtual_pointer_v1_motion_absolute(p, t++, x, y, W, H); zwlr_virtual_pointer_v1_frame(p); }
    else if (!strncmp(riga, "click", 5)) {
      zwlr_virtual_pointer_v1_button(p, t++, 272, 1); zwlr_virtual_pointer_v1_frame(p); wl_display_flush(dpy); usleep(60000);
      zwlr_virtual_pointer_v1_button(p, t++, 272, 0); zwlr_virtual_pointer_v1_frame(p);
    } else if (sscanf(riga, "sleep %u", &ms) == 1) { wl_display_flush(dpy); usleep(ms * 1000); }
    wl_display_roundtrip(dpy);
    fprintf(stderr, "fatto: %s", riga);
  }
  zwlr_virtual_pointer_v1_destroy(p); wl_display_roundtrip(dpy);
  return 0;
}
