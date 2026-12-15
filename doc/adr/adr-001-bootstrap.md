# Mingle Town Is Generic Diablo Town

## Status

Accepted.

## Context

DiabloTown (https://diablo.town and https://github.com/lofimx/diablotown) is a "serious joke" satirical program which implements a videogame 2D world similar to Gather Town (https://gather.town). We want to make something similar but generic in terms of presentation and optional features.

## Decision

Mingle Town will be a generic framework for hosting a variety of different Gather Town equivalents. Mingle Town will itself present a loading screen and then offer users to select from worlds, each of which may render differently and offer different feature sets (different chat modes, combat, file share, etc.).

An example of a different rendering might be simple 2D rendering vs. first-person 3D.

## Consequences

The flexibility of Mingle Town does create some complexity and we'll probably want to segregate the database between the different "games" available: a chatless Doom Town will have different storage needs than a 2D JRPG with virtual offices, persistent chat, and file sharing.
