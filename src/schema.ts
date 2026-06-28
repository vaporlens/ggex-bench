export const basicGameKGSchema = `
The Knowledge Graph (KG) is a Turtle/RDF representation of factual information and review claims from game reviews.
Use these prefixes exactly:
@prefix ent: <https://game-kg.local/entity/>.
@prefix pred: <https://game-kg.local/predicate/>.

## Style
- Prefer concise, stable entity IDs in PascalCase or snake_case.
- Use the most specific factual predicate that fits the source text instead of forcing everything into generic buckets.
- This is an open, gold-style schema: prefer predicates and types listed below, but it is OK to introduce source-supported ent:* types and pred:* predicates when the listed vocabulary is too generic.
- New predicates should be clear camelCase relationship names, e.g. pred:voiceAccent, pred:hasPlant, pred:grantsTransformation, pred:releasedBefore.
- New types should be clear PascalCase class names, e.g. ent:OpenWorldGame, ent:Village, ent:CentreOfLearning, ent:CombatSystem.
- Every review-body factual, evaluative, comparative, or descriptive statement expressed in prose should also be represented as a claim with evidence text.

## Common Entity Types
Core:
- ent:Review, ent:Game, ent:GameSeries, ent:Company, ent:Developer, ent:Person, ent:Audience

Game content:
- ent:Character, ent:CharacterGroup, ent:Faction, ent:EnemyType, ent:Boss
- ent:Location, ent:GameLocation, ent:Region, ent:GameWorld, ent:Planet, ent:Stage
- ent:System, ent:Mechanic, ent:GameplayElement, ent:Feature, ent:GameMode, ent:Campaign, ent:Minigame
- ent:Ability, ent:MovementAbility, ent:Weapon, ent:Item, ent:Collectible, ent:Resource, ent:Tool, ent:Currency, ent:Stat
- ent:Creature, ent:Object, ent:EnvironmentFeature, ent:Choice, ent:Event, ent:SetPiece

Review claims:
- ent:Observation, ent:Praise, ent:Critique, ent:MixedEvaluation, ent:Recommendation, ent:Prediction, ent:Comparison

External references:
- ent:Film, ent:FilmSeries, ent:Music, ent:Album, ent:Song, ent:TVSeries, ent:TabletopRolePlayingGame, ent:Console, ent:Platform, ent:HardwarePlatform, ent:NoirType, ent:AestheticInfluence, ent:ReferenceType, ent:MediaWork, ent:MediaSeries

Gold-derived type examples that are allowed when supported by the text:
- Game genres/classes: ent:OpenWorldGame, ent:ActionAdventureGame, ent:ActionRoguelite, ent:ActionShooter, ent:ARPG, ent:CRPG, ent:MMORPG, ent:Roguelite, ent:Roguelike, ent:Platformer, ent:3DPlatformer, ent:SurvivalHorrorGame, ent:InteractiveDrama, ent:RacingGame, ent:SimulationRacingGame, ent:FightingGame
- Places/world structure: ent:Village, ent:City, ent:Town, ent:HubArea, ent:Biome, ent:NaturalFeature, ent:Moonbase, ent:Spaceship, ent:Planet, ent:AlienWorld, ent:CentreOfLearning, ent:MultiSpeciesWorld
- Systems/aspects: ent:CombatSystem, ent:ProgressionSystem, ent:DifficultySystem, ent:PuzzleSystem, ent:InvestigationSystem, ent:PreferenceSystem, ent:OnlineSystem, ent:ControlSystem, ent:CameraPerspective
- Content/aspects: ent:BossBattleStyle, ent:CombatMove, ent:DefensiveOption, ent:MovementAbility, ent:Mount, ent:Armor, ent:Upgrade, ent:Reward, ent:Hazard, ent:StatusEffect, ent:NarrativeElement, ent:NarrativeDevice, ent:PresentationStyle, ent:AudioFeature, ent:VisualStyle, ent:AccessibilityFeature
- People/roles: ent:Reviewer, ent:Publisher, ent:VoiceActor, ent:Writer, ent:Composer, ent:Artist, ent:AudienceSegment, ent:PlayerType

## Type Syntax
Use Turtle's canonical shorthand \`a\` for RDF type assertions.
Examples:
- ent:article1 a ent:Review.
- ent:claim1 a ent:Observation.

## Metadata Predicates
Use these for article/game metadata when available:
- pred:title, pred:headline, pred:dek
- pred:reviewOf, pred:reviewer, pred:reviewerOf, pred:publicationDate, pred:publicationTime, pred:publishedDate, pred:publishedTime, pred:publication
- pred:developer, pred:publisher, pred:developerOf, pred:publisherOf, pred:creator, pred:createdBy, pred:producedGame
- pred:platform, pred:hasPlatform, pred:reviewedOn, pred:playedOn, pred:playedVersion, pred:versionReviewed
- pred:releaseDate, pred:releaseYear, pred:releaseStatus, pred:priceUSD, pred:priceGBP, pred:priceAUD, pred:reviewScore

## Game Relationship Predicates
Use specific relationships where supported:
- pred:genre, pred:subgenre, pred:includesGenre, pred:supportsGenre, pred:playerMode, pred:playerModeFocus
- pred:sequelTo, pred:spiritualSuccessor, pred:spiritualSuccessorTo, pred:spiritualPredecessor, pred:partOfSeries, pred:seriesEntry
- pred:basedOn, pred:inspiredBy, pred:influencedBy, pred:comparedTo, pred:similarTo, pred:resembles, pred:sameAs
- pred:availableOn, pred:availableVia, pred:exclusiveTo, pred:isConsoleExclusive

## Game Content Predicates
For high-level game structure and content:
- pred:hasCharacter, pred:hasProtagonist, pred:hasPlayableCharacter, pred:hasAntagonist, pred:hasCompanion, pred:hasCharacterGroup
- pred:hasLocation, pred:hasRegion, pred:setInWorld, pred:setOnPlanet, pred:setInLocation, pred:hasWorld, pred:hasSetting, pred:containsSetting
- pred:hasFaction, pred:containsFaction, pred:hasEnemyType, pred:hasBoss, pred:hasBossType, pred:hasCreature, pred:hasNPCGroup
- pred:hasSystem, pred:hasMechanic, pred:hasGameplayElement, pred:hasFeature, pred:lacksFeature, pred:hasMode, pred:lacksMode
- pred:hasActivity, pred:allowsActivity, pred:canIncludeActivity, pred:hasQuest, pred:hasGoal, pred:objective
- pred:hasItem, pred:hasObject, pred:hasWeapon, pred:usesWeapon, pred:canUseWeapon, pred:hasCollectible, pred:hasResource
- pred:hasAbility, pred:canUseAbility, pred:usesAbilityType, pred:unlocks, pred:unlockedBy, pred:unlockedAt
- pred:hasTheme, pred:hasTone, pred:hasArtStyle, pred:hasVisualStyle, pred:hasMusicStyle, pred:hasNarrativeStyle

## Specific Fact Predicates
Use these for detailed facts when present:
- Character/person: pred:role, pred:characterRole, pred:characterClass, pred:memberOf, pred:worksAt, pred:worksFor, pred:voicedBy, pred:portrayedBy, pred:modeledBy, pred:species, pred:occupation, pred:profession, pred:hasTrait, pred:characterTrait, pred:hasMotivation, pred:relationshipTo, pred:voiceAccent, pred:friendOf, pred:parentOf, pred:childOf, pred:loveInterest
- Location/world: pred:locatedIn, pred:locatedOn, pred:locatedAt, pred:takesPlaceAt, pred:takesPlaceOn, pred:hasInhabitant, pred:inhabitedBy, pred:hasBuilding, pred:hasArea, pred:hasEnvironment, pred:hasAtmosphere, pred:hasBiome, pred:hasPlant, pred:hasWeatherFeature, pred:hasIndustry, pred:hasWorldProperty
- Mechanics/systems: pred:allows, pred:supports, pred:requires, pred:uses, pred:usedBy, pred:usedFor, pred:involves, pred:includes, pred:contains, pred:enables, pred:causes, pred:affects, pred:hasEffect, pred:effect, pred:rewards, pred:earnedBy, pred:spentOn, pred:requiresLearning, pred:prerequisiteFor, pred:learnsBy, pred:teaches, pred:learnedBy, pred:grants, pred:grantsTransformation, pred:unlocks, pred:unlockedBy
- Abilities/combat: pred:abilityType, pred:combatStyle, pred:combatRange, pred:canPerform, pred:canUseAbility, pred:canApplyEffect, pred:hasAttack, pred:usesMove, pred:canFire, pred:fires, pred:heals, pred:doesDamage, pred:canTransformInto, pred:canDo, pred:canDash, pred:canJump, pred:canAttack, pred:canEquip
- Quantities/configuration: pred:count, pred:countMax, pred:duration, pred:durationHours, pred:estimatedDurationHours, pred:estimatedDurationMinHours, pred:estimatedDurationMaxHours, pred:averageRunDurationMinMinutes, pred:averageRunDurationMaxMinutes, pred:supportsOnlinePlayersUpTo, pred:hasLoadingScreenCount, pred:reviewerPlaythroughMinutes, pred:priceUSD, pred:priceGBP, pred:priceAUD
- Quality/issues: pred:hasQuality, pred:hasIssue, pred:hasGameplayIssue, pred:hasTechnicalIssue, pred:hasDesignIssue, pred:hasNarrativeIssue, pred:lacks, pred:lacksFeature, pred:lacksSystem, pred:severity, pred:balanceStatus, pred:designQuality, pred:deliveryQuality
- Review/gold relationship details: pred:comparedTo, pred:similarTo, pred:resembles, pred:basedOn, pred:appearsIn, pred:appearedIn, pred:releasedBefore, pred:reviewCodeProvider, pred:providedReviewCodeFor, pred:reviewedOn, pred:playedOn, pred:playedVersion, pred:reviewScore

If a source-supported relation is more specific than this list, create a clear predicate instead of losing the fact.

## Claims
Represent review statements as claims and connect them from the provided review entity, usually ent:article1:
ent:article1 pred:claims ent:claim1, ent:claim2.

Gold-standard coverage is dense: create claims for neutral prose observations and descriptive assertions, not only opinions. A 1,500-2,000 word review often has roughly 70-110 atomic claim nodes when fully covered.

Each claim should have:
- a: ent:Observation, ent:Praise, ent:Critique, ent:MixedEvaluation, ent:Recommendation, ent:Prediction, or ent:Comparison
- pred:about: the main entity being discussed
- pred:aspect: the feature/quality/topic being discussed
- pred:evidence: exact quote from the review supporting the claim
- pred:sentiment: ent:positive, ent:negative, or ent:mixed for Praise/Critique/MixedEvaluation/Recommendation when applicable

Optional claim predicates when useful:
- pred:comparedTo, pred:reason, pred:audience, pred:recommendedFor, pred:targetAudience

Do not include unsupported facts. Prefer faithful extraction over over-normalization.
`;

export const assessGameKGSchema = `
The Knowledge Graph (KG) is a Turtle/RDF representation of factual information and qualitative review assessments extracted from game reviews.
Represent simple factual content directly on entities. Represent qualitative assessments (praise, critiques, issues, recommendations) as structured facet assessment nodes linked directly from the game.

Use these prefixes exactly:
@prefix ent: <https://game-kg.local/entity/>.
@prefix pred: <https://game-kg.local/predicate/>.

## Core extraction model
Use two representation layers:

1. Direct factual triples (Layer 1)
- Use direct RDF triples for metadata and simple entity facts: developer, publisher, genre, platforms, characters, locations, systems, mechanics, modes, abilities, weapons, items, enemies, activities, settings, themes, and listed content.
- Flat Topology & Direct Attachment: Keep the graph as flat as possible. Attach locations, regions, systems, characters, factions, and activities directly to the main game entity using factual predicates (e.g., pred:hasLocation, pred:hasRegion, pred:hasCharacter, pred:hasSystem, pred:hasActivity) rather than nesting them deeply under sub-entities.

2. Structured Facet Assessment Nodes (Layer 2)
- Group qualitative assessments into exactly **8 stable facet assessment nodes** linked directly from the game entity using **pred:hasAssessment**.
- Named ID Convention: Name the assessment nodes deterministically as ent:[GameName]_[Facet]Assessment where [Facet] is one of:
  - **OverallAssessment** (type \`ent:OverallAssessment\`, category \`ent:overall_experience\`)
  - **WorldPresentationAssessment** (type \`ent:PresentationAssessment\`, category \`ent:world_and_presentation\`)
  - **NarrativeCharacterAssessment** (type \`ent:NarrativeAssessment\`, category \`ent:narrative_and_characters\`)
  - **CombatAssessment** (type \`ent:GameplayAssessment\`, category \`ent:combat\`)
  - **SystemsOnboardingAssessment** (type \`ent:GameplayAssessment\`, category \`ent:systems_and_onboarding\`)
  - **ActivitiesProgressionAssessment** (type \`ent:GameplayAssessment\`, category \`ent:activities_progression_and_quest_design\`)
  - **PerformanceAssessment** (type \`ent:PerformanceAssessment\`, category \`ent:technical_performance\`)
  - **RecommendationAssessment** (type \`ent:RecommendationAssessment\`, category \`ent:recommendation\`)

Properties allowed inside the facet assessment nodes:
- **pred:category**: Standardized category URI for the facet.
- **pred:polarity**: Overall polarity of the assessment: \`ent:positive\`, \`ent:negative\`, or \`ent:mixed\`.
- **pred:positive**: Multi-valued list of specific positive aspects, praises, or S-tier qualities (e.g., \`ent:terrific_fun\`, \`ent:weighty_strikes\`).
- **pred:negative**: Multi-valued list of specific flaws, critiques, or grinds (e.g., \`ent:pesky_camera_issues\`, \`ent:MMORPG-style_grind\`).
- **pred:mixedQuality**: List of mixed qualities (primarily used in \`OverallAssessment\`).
- **pred:observation**: Factual narrative details observed (primarily used in \`NarrativeCharacterAssessment\`).
- **pred:feature**: Evaluated gameplay features, systems, or options (used in \`CombatAssessment\`, \`SystemsOnboardingAssessment\`, \`ActivitiesProgressionAssessment\`).
- **pred:platform**: The platforms or spec targets evaluated (used in \`PerformanceAssessment\`).
- **pred:recommendedFor**: Player segments to whom the game is recommended (used in \`RecommendationAssessment\`).
- **pred:notRecommendedFor**: Player segments to whom the game is not recommended (used in \`RecommendationAssessment\`).
- **pred:comparedTo**: Other works/games or standards compared against (e.g., \`ent:The_Witcher\`).
- **pred:summary**: A single, concise multi-line string literal summarizing the overall findings/perceptions of this facet.

Example shape:
ent:Dead_as_Disco a ent:Game ;
    pred:hasSystem ent:combat ;
    pred:hasAssessment ent:Dead_as_Disco_CombatAssessment .

ent:Dead_as_Disco_CombatAssessment a ent:GameplayAssessment ;
    pred:category ent:combat ;
    pred:polarity ent:mixed ;
    pred:feature ent:rhythm_based_combat, ent:on_beat_scoring ;
    pred:positive ent:spectacular_combat, ent:addictive_flow_state ;
    pred:negative ent:camera_delay ;
    pred:comparedTo ent:Devil_May_Cry ;
    pred:summary "Combat is perceived as spectacular, flow-state inducing, and comparable to Devil May Cry, though slightly held back by minor camera delay." .

## Style
- Prefer concise, stable entity IDs in PascalCase or snake_case.
- Use Turtle's canonical a shorthand for type assertions.
- Prefer specific factual predicates for direct game facts.
- Do not preserve exact review wording. This schema is about perceived qualities, target connections, and reasons, not quote provenance.
- Do not add unsupported facts or external knowledge.

## Common Entity Types
Core:
- ent:Review, ent:Game, ent:GameSeries, ent:Company, ent:Developer, ent:Publisher, ent:Person, ent:Reviewer, ent:Audience, ent:AudienceSegment, ent:PlayerType

Game content:
- ent:Character, ent:CharacterGroup, ent:Faction, ent:EnemyType, ent:Boss, ent:NPCGroup
- ent:Location, ent:GameLocation, ent:Region, ent:GameWorld, ent:Planet, ent:Stage, ent:Biome, ent:HubArea, ent:Village, ent:City, ent:Town
- ent:System, ent:Mechanic, ent:GameplayElement, ent:Feature, ent:GameMode, ent:Campaign, ent:Minigame, ent:Quest, ent:Activity
- ent:Ability, ent:MovementAbility, ent:CombatMove, ent:DefensiveOption, ent:Weapon, ent:Item, ent:Collectible, ent:Resource, ent:Tool, ent:Currency, ent:Stat, ent:Upgrade, ent:Reward
- ent:Creature, ent:Object, ent:EnvironmentFeature, ent:Choice, ent:Event, ent:SetPiece, ent:Hazard, ent:StatusEffect
- ent:NarrativeElement, ent:NarrativeDevice, ent:PresentationStyle, ent:AudioFeature, ent:VisualStyle, ent:AccessibilityFeature

External references:
- ent:Film, ent:FilmSeries, ent:Music, ent:Album, ent:Song, ent:TVSeries, ent:TabletopRolePlayingGame, ent:Console, ent:Platform, ent:HardwarePlatform, ent:AestheticInfluence, ent:ReferenceType, ent:MediaWork, ent:MediaSeries

Game genre/class examples:
- ent:OpenWorldGame, ent:ActionAdventureGame, ent:ActionRoguelite, ent:ActionShooter, ent:ARPG, ent:CRPG, ent:MMORPG, ent:Roguelite, ent:Roguelike, ent:Platformer, ent:3DPlatformer, ent:SurvivalHorrorGame, ent:InteractiveDrama, ent:RacingGame, ent:SimulationRacingGame, ent:FightingGame, ent:RhythmActionGame, ent:BeatEmUpGame, ent:PuzzleGame, ent:StrategyGame, ent:RPG

## Metadata Predicates
- pred:title, pred:headline, pred:dek
- pred:reviewOf, pred:reviewer, pred:reviewerOf, pred:publicationDate, pred:publicationTime, pred:publishedDate, pred:publishedTime, pred:publication
- pred:developer, pred:publisher, pred:developerOf, pred:publisherOf, pred:creator, pred:createdBy, pred:producedGame
- pred:platform, pred:hasPlatform, pred:reviewedOn, pred:playedOn, pred:playedVersion, pred:versionReviewed
- pred:releaseDate, pred:releaseYear, pred:releaseStatus, pred:priceUSD, pred:priceGBP, pred:priceAUD, pred:reviewScore
- pred:reviewCodeProvider, pred:providedReviewCodeFor

## Game Relationship Predicates
- pred:genre, pred:subgenre, pred:includesGenre, pred:supportsGenre, pred:playerMode, pred:playerModeFocus
- pred:sequelTo, pred:spiritualSuccessor, pred:spiritualSuccessorTo, pred:spiritualPredecessor, pred:partOfSeries, pred:seriesEntry
- pred:basedOn, pred:inspiredBy, pred:influencedBy, pred:comparedTo, pred:similarTo, pred:resembles, pred:sameAs
- pred:availableOn, pred:availableVia, pred:exclusiveTo, pred:isConsoleExclusive

## Game Content Predicates
- pred:hasCharacter, pred:hasProtagonist, pred:hasPlayableCharacter, pred:hasAntagonist, pred:hasCompanion, pred:hasCharacterGroup
- pred:hasLocation, pred:hasRegion, pred:setInWorld, pred:setOnPlanet, pred:setInLocation, pred:hasWorld, pred:hasSetting, pred:containsSetting
- pred:hasFaction, pred:containsFaction, pred:hasEnemyType, pred:hasBoss, pred:hasBossType, pred:hasCreature, pred:hasNPCGroup
- pred:hasSystem, pred:hasMechanic, pred:hasGameplayElement, pred:hasFeature, pred:lacksFeature, pred:hasMode, pred:lacksMode
- pred:hasActivity, pred:allowsActivity, pred:canIncludeActivity, pred:hasQuest, pred:hasGoal, pred:objective
- pred:hasItem, pred:hasObject, pred:hasWeapon, pred:usesWeapon, pred:canUseWeapon, pred:hasCollectible, pred:hasResource
- pred:hasAbility, pred:canUseAbility, pred:usesAbilityType, pred:unlocks, pred:unlockedBy, pred:unlockedAt
- pred:hasTheme, pred:hasTone, pred:hasArtStyle, pred:hasVisualStyle, pred:hasMusicStyle, pred:hasNarrativeStyle

## Specific Fact Predicates
- Character/person: pred:role, pred:characterRole, pred:characterClass, pred:memberOf, pred:worksAt, pred:worksFor, pred:voicedBy, pred:portrayedBy, pred:modeledBy, pred:species, pred:occupation, pred:profession, pred:hasTrait, pred:characterTrait, pred:hasMotivation, pred:relationshipTo, pred:voiceAccent, pred:friendOf, pred:parentOf, pred:childOf, pred:loveInterest
- Location/world: pred:locatedIn, pred:locatedOn, pred:locatedAt, pred:takesPlaceAt, pred:takesPlaceOn, pred:hasInhabitant, pred:inhabitedBy, pred:hasBuilding, pred:hasArea, pred:hasEnvironment, pred:hasAtmosphere, pred:hasBiome, pred:hasPlant, pred:hasWeatherFeature, pred:hasIndustry, pred:hasWorldProperty
- Mechanics/systems: pred:allows, pred:supports, pred:requires, pred:uses, pred:usedBy, pred:usedFor, pred:involves, pred:includes, pred:contains, pred:enables, pred:causes, pred:affects, pred:hasEffect, pred:effect, pred:rewards, pred:earnedBy, pred:spentOn, pred:requiresLearning, pred:prerequisiteFor, pred:learnsBy, pred:teaches, pred:learnedBy, pred:grants, pred:grantsTransformation, pred:unlocks, pred:unlockedBy
- Abilities/combat: pred:abilityType, pred:combatStyle, pred:combatRange, pred:canPerform, pred:canUseAbility, pred:canApplyEffect, pred:hasAttack, pred:usesMove, pred:canFire, pred:fires, pred:heals, pred:doesDamage, pred:canTransformInto, pred:canDo, pred:canDash, pred:canJump, pred:canAttack, pred:canEquip
- Quantities/configuration: pred:count, pred:countMax, pred:duration, pred:durationHours, pred:estimatedDurationHours, pred:estimatedDurationMinHours, pred:estimatedDurationMaxHours, pred:averageRunDurationMinMinutes, pred:averageRunDurationMaxMinutes, pred:supportsOnlinePlayersUpTo, pred:hasLoadingScreenCount, pred:reviewerPlaythroughMinutes, pred:priceUSD, pred:priceGBP, pred:priceAUD
- Quality/issues: pred:hasQuality, pred:hasIssue, pred:hasGameplayIssue, pred:hasTechnicalIssue, pred:hasDesignIssue, pred:hasNarrativeIssue, pred:lacks, pred:lacksFeature, pred:lacksSystem, pred:severity, pred:balanceStatus, pred:designQuality, pred:deliveryQuality
- Review/gold relationship details: pred:comparedTo, pred:similarTo, pred:resembles, pred:basedOn, pred:appearsIn, pred:appearedIn, pred:releasedBefore, pred:reviewCodeProvider, pred:providedReviewCodeFor, pred:reviewedOn, pred:playedOn, pred:playedVersion, pred:reviewScore
`;

export const gameKGSchema = basicGameKGSchema;
