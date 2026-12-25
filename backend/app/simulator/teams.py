"""Fictional teams and player rosters for Krikbuzz Live simulator."""

from typing import Dict, List

TEAMS: Dict[str, Dict[str, List[str]]] = {
    "Chennai Strikers": {
        "batters": [
            "Aarav Iyer",
            "Karthik Menon",
            "Devansh Nair",
            "Raghav Subramanian",
            "Siddharth Krishnan",
            "Vikramaditya Rao",
            "Pranav Chandrasekhar",
            "Harsha Vardhan",
            "Nikhil Balaji",
            "Surya Teja",
            "Arjun Natarajan",
        ],
        "bowlers": [
            "Nikhil Balaji",
            "Surya Teja",
            "Arjun Natarajan",
            "Harsha Vardhan",
            "Pranav Chandrasekhar",
        ],
    },
    "Mumbai Warriors": {
        "batters": [
            "Rohan Deshmukh",
            "Kabir Kulkarni",
            "Vivaan Sawant",
            "Aryan Joshi",
            "Tanmay Patil",
            "Shreyas Gokhale",
            "Omkar Bhosale",
            "Rishabh Tendulkar",
            "Kunal Shinde",
            "Yash Salvi",
            "Mihir Pawar",
        ],
        "bowlers": [
            "Kunal Shinde",
            "Yash Salvi",
            "Mihir Pawar",
            "Omkar Bhosale",
            "Rishabh Tendulkar",
        ],
    },
}


def get_batting_order(team_name: str) -> List[str]:
    if team_name in TEAMS:
        return list(TEAMS[team_name]["batters"])
    return [f"{team_name} Batter {i}" for i in range(1, 12)]


def get_bowlers(team_name: str) -> List[str]:
    if team_name in TEAMS:
        return list(TEAMS[team_name]["bowlers"])
    return [f"{team_name} Bowler {i}" for i in range(1, 6)]
