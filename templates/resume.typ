#let resume = json("resume.json")
#let style = json("style.json")

#let accent = rgb(style.accent)
#let body-size = style.bodySize * 1pt
#let name-size = style.nameSize * 1pt
#let leading = if style.density == "tight" { 0.48em } else if style.density == "compact" { 0.56em } else { 0.62em }
#let block-gap = if style.density == "tight" { 4.5pt } else if style.density == "compact" { 6.5pt } else { 8pt }
#let section-gap = if style.density == "tight" { 7pt } else if style.density == "compact" { 9pt } else { 11pt }

#let paper-name = if "paper" in style { style.paper } else { "a4" }
#set page(paper: paper-name, margin: style.marginMm * 1mm)
#set text(font: style.fontBody, size: body-size, fill: rgb("#1c1917"), hyphenate: false)
#set par(leading: leading, justify: false)
#set list(indent: 0.7em, body-indent: 0.45em, marker: text(fill: accent)[•])

#let contact-bits = {
  let bits = ()
  for value in (
    resume.contact.location,
    resume.contact.phone,
    resume.contact.email,
    resume.contact.linkedin,
    resume.contact.github,
    resume.contact.portfolio,
    resume.contact.website,
  ) {
    if value != "" { bits.push(value) }
  }
  bits
}

#let contact-line = {
  let bits = contact-bits
  if bits.len() == 0 { return }
  let mid = calc.min(3, bits.len())
  text(size: 9pt, fill: rgb("#44403c"))[#bits.slice(0, mid).join("   ·   ")]
  if bits.len() > mid {
    linebreak()
    text(size: 9pt, fill: rgb("#44403c"))[#bits.slice(mid).join("   ·   ")]
  }
}

#let header = {
  let name = text(font: style.fontHeading, size: name-size, weight: "bold", fill: accent)[#resume.contact.fullName]
  let meta = text(size: 9pt, fill: rgb("#44403c"))[#contact-line]
  if style.headerStyle == "centered" {
    align(center)[#name]
    v(3pt)
    align(center)[#meta]
  } else if style.headerStyle == "stacked" {
    name
    v(2pt)
    meta
  } else if style.headerStyle == "rule" {
    name
    v(3pt)
    meta
    v(5pt)
    line(length: 100%, stroke: 0.7pt + accent)
  } else {
    name
    v(3pt)
    meta
  }
  v(section-gap)
}

#let section-title(title) = {
  v(2pt)
  text(font: style.fontHeading, size: 10.5pt, weight: "bold", fill: accent, tracking: 0.04em)[#upper(title)]
  v(2pt)
  line(length: 100%, stroke: 0.4pt + rgb("#d6d3d1"))
  v(5pt)
}

#let dates-row(primary, dates) = {
  grid(
    columns: (1fr, auto),
    column-gutter: 10pt,
    align: (horizon + left, horizon + right),
    primary,
    text(size: 9.5pt, fill: rgb("#44403c"))[#dates],
  )
}

#let role-block(item) = {
  dates-row(
    text(weight: "bold")[#item.heading],
    item.dates,
  )
  if item.subheading != "" or item.location != "" {
    let line = item.subheading
    if item.location != "" {
      line = if line == "" { item.location } else { line + "  |  " + item.location }
    }
    text(style: "italic", size: 10pt)[#line]
  }
  if "url" in item and item.url != "" {
    linebreak()
    text(size: 9pt, fill: rgb("#44403c"))[#item.url]
  }
  if "tech" in item and item.tech.len() > 0 {
    linebreak()
    text(size: 9.5pt)[#item.tech.join(", ")]
  }
  if item.bullets.len() > 0 {
    v(2pt)
    list(..item.bullets.map(b => b.text))
  }
  v(block-gap)
}

#let edu-block(item) = {
  dates-row(
    text(weight: "bold")[#item.heading],
    item.dates,
  )
  let line = item.subheading
  if item.location != "" {
    line = if line == "" { item.location } else { line + "  |  " + item.location }
  }
  if line != "" { text(style: "italic", size: 10pt)[#line] }
  if item.detail != "" {
    linebreak()
    text(size: 9.5pt)[#item.detail]
  }
  if item.highlights.len() > 0 {
    v(2pt)
    list(..item.highlights.map(b => b.text))
  }
  v(block-gap)
}

#header

#for section in resume.sections {
  if section.kind == "summary" and resume.summary != "" {
    section-title(section.title)
    resume.summary
    v(block-gap)
  } else if section.kind == "education" and resume.education.len() > 0 {
    section-title(section.title)
    for item in resume.education { edu-block(item) }
  } else if section.kind == "experience" and resume.experience.len() > 0 {
    section-title(section.title)
    for item in resume.experience { role-block(item) }
  } else if section.kind == "projects" and resume.projects.len() > 0 {
    section-title(section.title)
    for item in resume.projects { role-block(item) }
  } else if section.kind == "skills" and resume.skills.len() > 0 {
    section-title(section.title)
    for group in resume.skills {
      text(weight: "bold")[#group.category]
      text[: ]
      text[#group.items.join(", ")]
      linebreak()
    }
    v(block-gap)
  } else if section.kind == "achievements" and resume.achievements.len() > 0 {
    section-title(section.title)
    for item in resume.achievements {
      dates-row(text(weight: "bold")[#item.title], item.date)
      if item.description != "" { item.description }
      v(block-gap)
    }
  } else if section.kind == "certifications" and resume.certifications.len() > 0 {
    section-title(section.title)
    for item in resume.certifications {
      dates-row([#item.name  |  #item.issuer], item.date)
      v(3pt)
    }
    v(block-gap)
  } else if section.kind == "extras" and resume.extras.len() > 0 {
    section-title(section.title)
    for item in resume.extras {
      text(weight: "bold")[#item.label]
      text[: ]
      text[#item.items.join(", ")]
      linebreak()
    }
  }
}
