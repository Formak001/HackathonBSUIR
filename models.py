from pydantic import BaseModel
from typing import List

class Data(BaseModel):
    old: str
    new: str
    div: str


class Change(BaseModel):
    old: str
    new: str
    type: str  # green / yellow / red
    comment: str


class GPTResponse(BaseModel):
    comment: str
    links: str
    translate: str
    changes: List[Change]

class NewLpa(BaseModel):
    lpa: str


class Chat(BaseModel):
    mess: str

class Ans(BaseModel):
    ans: str