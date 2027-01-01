"""Karakterlerin beden/yüz tarifleri. Yeni karakter eklemek için buraya bir tarif yazmak yeterli."""
SEVKET=dict(macro=dict(age_old=.42,muscle=.25,weight=.42,height=.05), detail={
 'nose/nose-hump-incr':.75,'nose/nose-scale-horiz-incr':.55,'nose/nose-scale-depth-incr':.55,'nose/nose-scale-vert-incr':.35,'nose/nose-width2-incr':.5,'nose/nose-point-down':.35,'nose/nose-volume-incr':.4,
 'eyes/*-eye-bag-incr':.8,'eyes/*-eye-bag-out':.5,'eyes/*-eye-eyefold-down':.5,'eyes/*-eye-height2-decr':.15,'eyes/*-eye-scale-incr':.25,
 'head/head-square':.45,'head/head-fat-incr':.4,'head/head-scale-horiz-incr':.25,'neck/neck-double-incr':.55,'neck/neck-scale-horiz-incr':.4,'neck/neck-scale-depth-incr':.3,
 'chin/chin-width-incr':.5,'chin/chin-prominent-incr':.25,'cheek/*-cheek-volume-incr':.35,'cheek/*-cheek-bones-incr':.3,'mouth/mouth-laugh-lines-in':.7,'mouth/mouth-angles-down':.35,
 'eyebrows/eyebrows-trans-forward':.5,'eyebrows/eyebrows-trans-down':.25,'forehead/forehead-trans-backward':.2,'ears/*-ear-scale-incr':.35,
 'stomach/stomach-pregnant-incr':.55,'torso/torso-scale-horiz-incr':.35,'torso/measure-shoulder-dist-incr':.35,'torso/torso-scale-depth-incr':.2})
PSIKOLOG=dict(macro=dict(age_old=.0,muscle=-.35,weight=-.25,height=.12), detail={
 'nose/nose-scale-vert-incr':.35,'nose/nose-width2-decr':.3,'nose/nose-point-up':.1,'nose/nose-hump-incr':.2,'nose/nose-scale-depth-incr':.25,
 'head/head-oval':.6,'head/head-scale-vert-incr':.08,'head/head-scale-horiz-decr':.1,'head/head-fat-decr':.25,
 'chin/chin-height-incr':.15,'chin/chin-width-decr':.2,'cheek/*-cheek-volume-decr':.25,'mouth/mouth-scale-horiz-decr':.15,'mouth/mouth-angles-up':.45,
 'eyes/*-eye-scale-incr':.2,'eyes/*-eye-bag-incr':.2,'eyebrows/eyebrows-angle-up':.3,'ears/*-ear-wing-incr':.35,'neck/neck-scale-horiz-decr':.3,'neck/neck-scale-vert-incr':.3})
USTA=dict(macro=dict(age_old=.10,muscle=.45,weight=.05,height=.1), detail={
 'nose/nose-hump-incr':.25,'nose/nose-scale-vert-incr':.1,'nose/nose-scale-depth-incr':.2,
 'head/head-square':.35,'chin/chin-width-incr':.3,'chin/chin-prominent-incr':.3,'cheek/*-cheek-bones-incr':.3,
 'eyes/*-eye-scale-incr':.3,'neck/neck-scale-horiz-incr':.15,'ears/*-ear-scale-incr':.1,
 'torso/measure-shoulder-dist-incr':.25})
