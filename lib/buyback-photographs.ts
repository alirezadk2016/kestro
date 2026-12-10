/**
 * The sell page's four steps, each with one of the owner-supplied ThinkPad
 * T480 photographs (10 December 2026). The owner found the AI-generated
 * process pictures that stood here artificial and out of step with the rest
 * of the site. These are the photographs the model pages show
 * (public/thinkpad-t480-6, -7, -1 and -2), the machine unretouched, cut out
 * of the white studio and set in the stage's own lit navy at 4:3: the owner,
 * the same day, of a light frame on a dark page, "match the background". The
 * studio's own shadow is kept, as a dark one. The navy is in the file, not
 * transparency: a client that is not sent WebP gets a JPEG, and a JPEG of a
 * transparent picture is black where the light should be.
 * Small previews reserve a readable loading state.
 */
export const buybackPhotographs = [
  {
    src: "/buyback-photographs/t480-front-navy.webp",
    width: 1448,
    height: 1086,
    blurDataURL:
      "data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAJAAwDASIAAhEBAxEB/8QAFwAAAwEAAAAAAAAAAAAAAAAAAQIDBv/EABwQAAEEAwEAAAAAAAAAAAAAAAEAAgMREiExQf/EABQBAQAAAAAAAAAAAAAAAAAAAAP/xAAXEQEAAwAAAAAAAAAAAAAAAAAAESFB/9oADAMBAAIRAxEAPwDPwta2i+PMHgulOQAPOsR4L4kCB6msca//2Q==",
  },
  {
    src: "/buyback-photographs/t480-keyboard-navy.webp",
    width: 1448,
    height: 1086,
    blurDataURL:
      "data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAJAAwDASIAAhEBAxEB/8QAFwAAAwEAAAAAAAAAAAAAAAAAAAMEBf/EABwQAAICAwEBAAAAAAAAAAAAAAECAAMEERIxE//EABUBAQEAAAAAAAAAAAAAAAAAAAID/8QAFhEBAQEAAAAAAAAAAAAAAAAAAREA/9oADAMBAAIRAxEAPwDFxcgJUE+FL6PrICZNe3VzHlV2fFGgIqEqEbhd/9k=",
  },
  {
    src: "/buyback-photographs/t480-closing-navy.webp",
    width: 1448,
    height: 1086,
    blurDataURL:
      "data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAJAAwDASIAAhEBAxEB/8QAFwAAAwEAAAAAAAAAAAAAAAAAAAIDBv/EAB0QAAICAQUAAAAAAAAAAAAAAAABAhEDEhMhI2H/xAAVAQEBAAAAAAAAAAAAAAAAAAACA//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AM9i2WuxyXqJy03w7QgFgf/Z",
  },
  {
    src: "/buyback-photographs/t480-rear-navy.webp",
    width: 1448,
    height: 1086,
    blurDataURL:
      "data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAJAAwDASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAgAG/8QAGBABAQADAAAAAAAAAAAAAAAAAQACITH/xAAVAQEBAAAAAAAAAAAAAAAAAAACA//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AM4IYcGGo1VB/9k=",
  },
] as const;
