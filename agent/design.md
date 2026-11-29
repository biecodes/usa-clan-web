# STRAY --- Website Design Specification

## 1. Design Overview

A bold, editorial portfolio website for an independent creative agency.
The visual direction combines oversized condensed typography,
high-contrast photography, strict grid layouts, and a limited
red/black/white palette.

**Core impression:** provocative, confident, experimental, premium, and
art-directed.

**Primary content:** agency introduction, positioning statement,
services, selected work, creative director profile, and contact prompt.

## 2. Visual Direction

-   Editorial art-direction inspired by contemporary fashion campaigns
    and independent creative studios.
-   Large typography is the main structural element, not merely
    decoration.
-   Photography uses dramatic lighting, close crops, monochrome imagery,
    and selective red/blue highlights.
-   Layouts alternate between saturated red panels and pale neutral
    panels.
-   Small utility labels and metadata create contrast with the oversized
    headlines.
-   Use generous negative space around key statements while keeping
    selected sections dense and graphic.

## 3. Color Palette

  -----------------------------------------------------------------------
  Token                   Approximate color       Usage
  ----------------------- ----------------------- -----------------------
  `--color-red`           `#C90000`               Hero panels,
                                                  selected-work panel,
                                                  contact section,
                                                  emphasis

  `--color-black`         `#171717`               Main background,
                                                  typography, dark image
                                                  treatment

  `--color-white`         `#F5F5F3`               Light panels, reversed
                                                  typography

  `--color-gray`          `#C9C9C9`               Neutral section
                                                  backgrounds

  `--color-muted`         `#777777`               Small metadata and
                                                  secondary labels
  -----------------------------------------------------------------------

Use red as a dominant brand color, not as a minor accent. Keep the
neutral surfaces slightly warm or gray rather than pure white.

## 4. Typography

### Display type

-   Use a heavy, wide or extended geometric sans-serif for major
    headlines.
-   Headlines are uppercase, tightly tracked, and set with compact
    line-height.
-   Use oversized display text for the agency name, service heading,
    positioning statement, and profile title.
-   Prefer bold, squared-off letterforms with a futuristic/editorial
    character.

### Supporting type

-   Use a clean neutral sans-serif for body copy, navigation, labels,
    and metadata.
-   Small text is intentionally restrained and compact.
-   Use uppercase micro-labels where appropriate.

### Type hierarchy

1.  **Hero wordmark:** extremely large, bold, uppercase.
2.  **Section headline:** large, heavy, uppercase, often split across
    lines.
3.  **Supporting statement:** medium-sized, high contrast.
4.  **Body copy:** small, concise paragraphs.
5.  **Metadata:** tiny labels, numbering, captions, and utility text.

## 5. Page Structure

The reference is a long-form desktop portfolio page presented as two
tall editorial columns. Recreate it as a vertically scrolling page with
the following sections.

### 5.1 Project overview / canvas

-   Place a small centered label above the page composition:
    `[PROJECT OVERVIEW]`.
-   Use a dark charcoal outer canvas.
-   On desktop, organize the visual content into two tall columns with a
    narrow gutter.
-   Each column contains stacked rectangular sections with sharp edges
    and minimal decoration.
-   Maintain consistent outer margins and alignment.

### 5.2 Hero --- agency introduction

-   Red background panel.
-   Place a small agency wordmark and compact utility information near
    the top.
-   Use a large, dramatic portrait as the dominant visual, cropped close
    and positioned centrally.
-   Add a short agency positioning statement beside the portrait.
-   Anchor the lower part of the panel with an oversized white `STRAY`
    wordmark.
-   Keep supporting labels very small so the main image and wordmark
    dominate.

### 5.3 Positioning statement

-   Light gray background.
-   Center a large, bold, uppercase statement across multiple lines:
    -   "WE CREATE BRANDS THAT DON'T ASK FOR"
    -   "ATTENTION --- THEY TAKE IT"
-   Insert a small row of two contrasting images between the statement
    blocks.
-   Add short red supporting copy on either side of the image row.
-   Keep the composition symmetrical and strongly typographic.

### 5.4 Services

-   Light gray background.
-   Present services as a numbered list with thin horizontal dividers.
-   Each row contains:
    -   two-digit index,
    -   service name,
    -   short description,
    -   concise outcome or category label.
-   Highlight one selected row with a red background and white text.
-   Follow the list with an oversized `SERVICES` display heading.
-   Add small supporting images as editorial accents around the heading.

Suggested service labels taken from the reference: 1. Strategy 2. Visual
Identity 3. Photo & Video 4. Digital 5. Art Direction

### 5.5 Selected work

-   Red background panel.
-   Use a large, dark, dramatic owl photograph on the left.
-   Place the heading `SELECTED WORK 26` on the right in large white
    display type.
-   Along the bottom, show a horizontal strip of project thumbnails.
-   Use consistent thumbnail sizing and tight spacing.
-   Add tiny labels or project metadata only where needed.

### 5.6 Statement / proof section

-   Light gray upper panel.
-   Display compact metrics in a vertical stack:
    -   `05` --- years experience
    -   `92%` --- returning clients
    -   `25+` --- projects delivered
-   Place a small monochrome video or project preview beneath the
    metrics.
-   On the right, use a large red statement:
    -   "LET'S MAKE SOMETHING TRULY BOLD"
-   Continue into a wide monochrome cinematic image showing a solitary
    figure in motion.
-   The image should span the full content width and act as a visual
    break.

### 5.7 Creative director profile

-   Light gray background.
-   Center a portrait with a subtle motion-blur or horizontal distortion
    treatment.
-   Overlay or closely position the name `MAYA COLLINS` above the
    portrait.
-   Place `CREATIVE DIRECTOR` in oversized black display type across the
    lower portrait area.
-   Add tiny role/location labels and short red side notes.
-   Keep the portrait and title as the primary focal point.

### 5.8 Contact / call to action

-   Red background.
-   Place a small image near the upper-left corner.
-   Use a large white headline:
    -   "STRONG IDEAS NEED DIRECTION"
-   Add a simple contact form on the right:
    -   Name
    -   Email
    -   Your idea
-   Use thin white divider lines between fields.
-   Include a circular submit control with a short action label.
-   Keep form styling minimal and editorial.

### 5.9 Closing wordmark

-   Light gray background.
-   Finish with an oversized red `STRAY` wordmark spanning most of the
    width.
-   Integrate one or two portrait/image crops into or around the
    lettering.
-   Add very small footer metadata at the bottom edges.
-   Avoid a conventional large footer navigation; let the wordmark act
    as the final visual statement.

## 6. Layout & Grid

### Desktop

-   Use a centered content container with generous page margins.
-   Use a 12-column grid or equivalent flexible grid.
-   Keep the two-column editorial composition visible at wide viewport
    sizes.
-   Alternate full-width color blocks and image-led sections.
-   Use hard rectangular edges; avoid rounded cards, soft shadows, and
    excessive borders.

### Tablet

-   Reduce the number of side-by-side elements.
-   Keep display type large but scale it fluidly.
-   Allow image/text pairs to stack when they become cramped.
-   Preserve the alternating red and neutral section rhythm.

### Mobile

-   Convert the editorial columns into one continuous vertical sequence.
-   Stack all split layouts.
-   Keep the hero portrait prominent and the `STRAY` wordmark large.
-   Scale display text with fluid sizing and prevent horizontal
    overflow.
-   Convert the thumbnail strip into a horizontally scrollable row if
    necessary.
-   Keep service rows readable and preserve the highlighted red row.
-   Stack the contact form fields vertically.

## 7. Spacing & Shape Language

-   Use a consistent spacing scale based on multiples of 4 or 8.
-   Give major sections generous vertical breathing room.
-   Use tight spacing inside typography-led compositions.
-   Prefer square corners and crisp panel boundaries.
-   Use thin rules for lists and form fields.
-   Avoid pill buttons, rounded cards, gradients, and decorative
    shadows.

## 8. Image Treatment

-   Prioritize high-quality, art-directed photography.
-   Use close-up portraits, animals, fashion/editorial subjects, and
    cinematic movement shots.
-   Mix red-tinted images, high-contrast black-and-white images, and
    images with selective cool highlights.
-   Use deliberate crops; subjects may be cropped by the panel edge when
    intentional, but key focal features should remain visible.
-   Add subtle motion blur or distortion only in selected editorial
    images.
-   Keep image frames rectangular and integrated into the grid.

## 9. Interaction Notes

-   The small grid/menu icon in the hero can open the site navigation.
-   The selected-work thumbnails can link to individual case studies.
-   The video preview can open or play a project reel.
-   The contact fields should support standard form input and
    validation.
-   The circular contact action should submit the form or advance to the
    next contact step.
-   Use restrained hover states: subtle color inversion, image reveal,
    or small motion rather than elaborate effects.

## 10. Accessibility & Implementation

-   Maintain readable contrast for small text, especially on red and
    gray surfaces.
-   Use semantic heading levels even when visual type sizes are
    unconventional.
-   Provide labels for all contact fields; do not rely on placeholders
    alone.
-   Add descriptive alt text to meaningful images.
-   Ensure keyboard focus is visible on navigation, thumbnails, and form
    controls.
-   Respect reduced-motion preferences for image distortion and
    transition effects.
-   Use responsive image sizes and lazy-load below-the-fold photography.

## 11. Design Tokens (Starter)

``` css
:root {
  --color-red: #C90000;
  --color-black: #171717;
  --color-white: #F5F5F3;
  --color-gray: #C9C9C9;
  --color-muted: #777777;

  --font-display: "Extended Display Sans", "Arial Black", sans-serif;
  --font-body: "Inter", Arial, sans-serif;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;
  --space-16: 64px;
}
```

## 12. Overall Design Principle

The design should feel like an independent creative agency's visual
manifesto: bold red and charcoal blocks, oversized typographic
statements, cinematic imagery, tiny editorial annotations, and a
carefully controlled grid. The typography and photography should carry
the experience; interface decoration should remain minimal.
